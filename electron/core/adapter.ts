export interface ProjectFiles { root: string; files: string[] }
export interface Detection { adapterId: string; confidence: number; entry?: string; warnings: string[] }
export interface BuildContext {
  workDir: string;               // isolated copy, never the user's original
  signal: AbortSignal;           // cancellation
  log(line: string): void;
}
export interface BuildAdapter {
  id: string;
  detect(project: ProjectFiles): Promise<Detection | null>;
  /** Returns the folder of static files that Electron will package. */
  build(project: ProjectFiles, ctx: BuildContext): Promise<string>;
}
