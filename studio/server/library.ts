import { readdir, stat, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { recordAudioRemovals } from "../shared/audio-removals";
import {
  manifestSchema,
  type Manifest,
  type Project,
  type ProjectFile,
  type FileGroup,
  type Scene,
  type Library,
  type CreateProjectInput,
} from "../shared/contracts";
import {
  HttpError,
  slugify,
  fileKind,
  type WorkspaceFiles,
} from "./files";
import type { SoundCatalog } from "./sound-catalog";
import type { OrganizationStore } from "./organization";

const projectRoots = ["projects", "scenes", "assets", "renders"];

function scaffoldScene(project: Manifest) {
  const title = project.name.replace(/[<>&"']/g, "");
  return {
    "core.js": `export const S = ${project.width};\nexport const W = ${project.width};\nexport const H = ${project.height};\nexport const FPS = ${project.fps};\nexport const DUR = ${project.duration};\n`,
    "scene.js": `import { W, H } from "./core.js";\n\nexport async function load() {}\n\nexport function draw(ctx, t) {\n  ctx.clearRect(0, 0, W, H);\n  ctx.fillStyle = "#202129";\n  ctx.fillRect(0, 0, W, H);\n}\n\nexport function subframes(t) { return 4; }\n`,
    "index.html": `<!doctype html>\n<html lang="pt-BR">\n<head><meta charset="utf-8"><title>${title}</title>\n<style>html,body{margin:0;background:#202129}canvas{display:block;width:100%;height:100vh;object-fit:contain}.bar{position:fixed;bottom:0;left:0;right:0;display:flex;gap:12px;padding:12px;background:#17181e;color:#fff;font:13px system-ui}.bar input{flex:1}body.render .bar{display:none}</style></head>\n<body><canvas id="c" width="${project.width}" height="${project.height}"></canvas><div class="bar"><button id="play">Tocar</button><input id="scrub" type="range" min="0" max="${project.duration}" step="0.001" value="0" aria-label="Tempo"><span id="time">0.00 s</span></div>\n<script type="module">\nimport { DUR, FPS } from "./core.js";\nimport { load, draw, subframes } from "./scene.js";\nimport { createMotionRenderer } from "../../tools/motion-blur.js";\nconst q = new URLSearchParams(location.search);\nif(q.has("render")) document.body.classList.add("render");\nawait load();\nconst canvas = document.querySelector("canvas");\nconst renderer = createMotionRenderer({canvas,draw,duration:DUR});\nwindow.motionRenderer = renderer;\nwindow.seek = (t) => renderer.render(t,1,FPS);\nwindow.seekBlur = (t,n,fps=FPS) => renderer.render(t,n,fps);\nwindow.subframes = subframes;\nwindow.ready = true;\nlet playing = false, base = 0, started = 0;\nconst scrub = document.querySelector("#scrub");\nconst show = (t) => {window.seek(t);scrub.value=t;document.querySelector("#time").textContent=t.toFixed(2)+" s";};\nscrub.oninput = () => {playing=false;show(+scrub.value);};\ndocument.querySelector("#play").onclick = () => {playing=!playing;base=+scrub.value;started=performance.now();};\nfunction tick(){if(playing)show((base+(performance.now()-started)/1000)%DUR);requestAnimationFrame(tick);}\nshow(Number(q.get("t")||0));\nif(!q.has("render"))tick();\n</script></body></html>\n`,
  };
}

export function validateScenes(scenes: Scene[], duration: number) {
  if (new Set(scenes.map((scene) => scene.id)).size !== scenes.length) {
    throw new HttpError(400, "As cenas precisam ter identificadores únicos.");
  }
  for (const scene of scenes) {
    if (scene.end > duration) {
      throw new HttpError(
        400,
        `A cena ${scene.name} ultrapassa a duração do projeto.`,
      );
    }
  }
  return [...scenes].sort((a, b) => a.start - b.start);
}

export function createProjectLibrary({
  files,
  organization,
  catalog,
}: {
  files: WorkspaceFiles;
  organization: OrganizationStore;
  catalog: SoundCatalog;
}) {
  const manifestQueues = new Map<string, Promise<unknown>>();

  async function projectIds() {
    const ids = new Set<string>();
    for (const root of projectRoots) {
      const entries = await readdir(join(files.root, root), {
        withFileTypes: true,
      }).catch((error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") {
          return [];
        }
        throw error;
      });
      for (const entry of entries) {
        if (
          entry.isDirectory() &&
          /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.name)
        ) {
          ids.add(entry.name);
        }
      }
    }
    return [...ids];
  }

  async function readManifest(id: string): Promise<Manifest> {
    if (
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) ||
      !(await projectIds()).includes(id)
    ) {
      throw new HttpError(404, "Projeto não encontrado.");
    }
    const file = Bun.file(join(files.root, "projects", id, "motion.json"));
    if (await file.exists()) {
      await files.workspacePath(`projects/${id}/motion.json`);
      const result = manifestSchema.safeParse(await file.json());
      if (!result.success || result.data.id !== id) {
        throw new HttpError(
          422,
          `Revise projects/${id}/motion.json: ${result.error?.issues[0]?.message ?? "id diferente da pasta"}.`,
        );
      }
      return result.data;
    }

    const source = Bun.file(join(files.root, "scenes", id, "index.html"));
    const html = (await source.exists()) ? await source.text() : "";
    const roots = await Promise.all(
      projectRoots.map(
        async (root) => await stat(join(files.root, root, id)).catch(() => null),
      ),
    );
    return manifestSchema.parse({
      schemaVersion: 1,
      id,
      name: html.match(/<title>([^<]+)<\/title>/i)?.[1] ?? id.replace(/-/g, " "),
      createdAt: new Date(
        Math.min(...roots.flatMap((info) => (info ? [info.birthtimeMs] : []))),
      ).toISOString(),
      status: "draft",
    });
  }

  async function getProject(id: string): Promise<Project> {
    const manifest = await readManifest(id);
    const groups: { path: string; group: FileGroup }[] = [
      { path: `scenes/${id}`, group: "source" },
      { path: `assets/${id}`, group: "assets" },
      { path: `renders/${id}`, group: "renders" },
      { path: `projects/${id}`, group: "context" },
    ];
    const scans = await Promise.all(
      groups.map(({ path, group }) => files.scanFiles(path, group)),
    );
    const extra = await Promise.all(
      manifest.contextPaths.map(async (path) => {
        const full = await files.workspacePath(path);
        const info = await stat(full);
        if (!info.isFile()) {
          throw new HttpError(
            422,
            `O contexto precisa apontar para um arquivo: ${path}`,
          );
        }
        return {
          path,
          name: path.split("/").at(-1)!,
          kind: "document" as const,
          group: "context" as const,
          size: info.size,
          modifiedAt: info.mtime.toISOString(),
        };
      }),
    );
    const localFiles = [...scans.flat(), ...extra];
    const audioPaths = [
      ...new Set([
        manifest.audition.track,
        ...manifest.audition.music.map((option) => option.file),
        ...manifest.audition.effects.flatMap((layer) =>
          layer.options.map((option) => option.file),
        ),
      ]),
    ].filter(
      (path) => !!path && !localFiles.some((file) => file.path === path),
    );
    const sharedAudio = await Promise.all(
      audioPaths.map(async (path) => {
        if (fileKind(path) !== "audio") {
          throw new HttpError(
            422,
            `O som precisa apontar para um áudio: ${path}`,
          );
        }

        const full = await files.workspacePath(path).catch((error: unknown) => {
          if (error instanceof HttpError && error.status === 404) {
            return undefined;
          }
          throw error;
        });

        if (!full) {
          return [];
        }

        const info = await stat(full);
        return [
          {
            path,
            name: path.split("/").at(-1)!,
            kind: "audio" as const,
            group: "assets" as const,
            size: info.size,
            modifiedAt: info.mtime.toISOString(),
          },
        ];
      }),
    );
    const projectFiles: ProjectFile[] = await Promise.all(
      [...localFiles, ...sharedAudio.flat()].map(files.withAudioHash),
    );
    const versionNames = [
      ...new Set(
        projectFiles
          .filter((file) => file.group === "renders")
          .map((file) => file.version!),
      ),
    ].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
    const versions = versionNames.map((name) => {
      const entries = projectFiles.filter((file) => file.version === name);
      return {
        name,
        files: entries,
        videos: entries.filter(
          (file) => file.kind === "video" && !file.path.includes("/variantes/"),
        ),
        modifiedAt: entries
          .map((file) => file.modifiedAt)
          .sort()
          .at(-1)!,
      };
    });
    const latest = versions.filter((version) => version.videos.length).at(-1);
    const preferred =
      latest?.videos.find((file) => file.name === `${id}.mp4`) ??
      latest?.videos.at(-1);
    const still = projectFiles.find(
      (file) => file.kind === "image" && file.path.includes("/stills/"),
    );
    const source = projectFiles.find(
      (file) => file.path === `scenes/${id}/index.html`,
    );
    const manifestInfo = await stat(
      join(files.root, "projects", id, "motion.json"),
    ).catch(() => null);
    const updated = [
      ...projectFiles.map((file) => file.modifiedAt),
      manifest.createdAt,
      ...(manifestInfo ? [manifestInfo.mtime.toISOString()] : []),
    ]
      .sort()
      .at(-1)!;
    return {
      manifest,
      files: projectFiles,
      versions,
      ...(still ? { cover: still.path } : {}),
      ...(preferred ? { latestVideo: preferred.path } : {}),
      ...(source ? { source: source.path } : {}),
      updatedAt: updated,
      totalSize: projectFiles.reduce((total, file) => total + file.size, 0),
      media: {},
    };
  }

  async function getLibrary(previewOrigin: string): Promise<Library> {
    const ids = await projectIds();
    const results = await Promise.allSettled(ids.map(getProject));
    const projects: Project[] = [];
    const issues: Library["issues"] = [];
    results.forEach((result, index) => {
      if (result.status === "fulfilled") {
        projects.push(result.value);
      } else {
        issues.push({
          project: ids[index],
          message:
            result.reason instanceof Error
              ? result.reason.message
              : "Não foi possível ler o projeto.",
        });
      }
    });
    return {
      root: files.root,
      previewOrigin,
      projects: projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      sounds: await catalog.catalogFiles(),
      issues,
      organization: await organization.readOrganization(ids),
    };
  }

  async function updateManifest(
    id: string,
    change: (manifest: Manifest) => Manifest | Promise<Manifest>,
  ) {
    const prior = manifestQueues.get(id) ?? Promise.resolve();
    const operation = prior
      .catch(() => {})
      .then(async () => {
        const saved = await readManifest(id);
        const updated = manifestSchema.parse(await change(saved));
        updated.notes = recordAudioRemovals({
          saved: saved.audition,
          current: updated.audition,
          notes: updated.notes,
        });
        await files.atomicWrite(
          `projects/${id}/motion.json`,
          JSON.stringify(updated, null, 2) + "\n",
        );
        return updated;
      });
    manifestQueues.set(id, operation);
    try {
      return await operation;
    } finally {
      if (manifestQueues.get(id) === operation) {
        manifestQueues.delete(id);
      }
    }
  }

  async function assertProjectFile(
    id: string,
    path: string,
  ): Promise<ProjectFile> {
    const project = await getProject(id);
    const file = project.files.find((entry) => entry.path === path);
    if (!file) {
      throw new HttpError(404, "O arquivo não pertence a este projeto.");
    }
    await files.workspacePath(path);
    return file;
  }

  async function createProject(input: CreateProjectInput) {
    const id = slugify(input.name);
    if (!id) {
      throw new HttpError(400, "Use letras ou números no nome do projeto.");
    }
    if ((await projectIds()).includes(id)) {
      throw new HttpError(
        409,
        "Já existe um projeto com esse nome. Escolha outro nome.",
      );
    }
    if (
      input.folderId &&
      !(await organization.readOrganization(await projectIds())).items.some(
        (item) => item.kind === "folder" && item.id === input.folderId,
      )
    ) {
      throw new HttpError(404, "A pasta de destino não existe mais.");
    }
    const created: string[] = [];
    try {
      for (const root of projectRoots) {
        await mkdir(join(files.root, root), { recursive: true });
        await mkdir(join(files.root, root, id));
        created.push(join(files.root, root, id));
      }
      const manifest = manifestSchema.parse({
        ...input,
        schemaVersion: 1,
        id,
        createdAt: new Date().toISOString(),
      });
      await files.writeNew(
        `projects/${id}/motion.json`,
        JSON.stringify(manifest, null, 2) + "\n",
      );
      await files.writeNew(
        `projects/${id}/context/brief.md`,
        `# ${input.name}\n\n${input.brief || input.description || "Descreva o objetivo, o público e a direção visual deste motion design."}\n`,
      );
      for (const [name, content] of Object.entries(scaffoldScene(manifest))) {
        await files.writeNew(`scenes/${id}/${name}`, content);
      }
      const project = await getProject(id);
      await organization.changeOrganization(
        { action: "move", key: `project:${id}`, parentId: input.folderId },
        projectIds,
      );
      return project;
    } catch (error) {
      await Promise.all(
        created.map((folder) => rm(folder, { recursive: true, force: true })),
      );
      throw error;
    }
  }

  return {
    projectIds,
    readManifest,
    getProject,
    getLibrary,
    updateManifest,
    assertProjectFile,
    createProject,
  };
}

export type ProjectLibrary = ReturnType<typeof createProjectLibrary>;
