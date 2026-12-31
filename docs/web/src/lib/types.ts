export interface Heading { readonly level: number; readonly id: string; readonly text: string }
export interface DocPage { readonly slug: string; readonly section: string; readonly title: string; readonly description: string; readonly html: string; readonly headings: readonly Heading[] }
export interface SearchEntry { readonly page: string; readonly id: string; readonly heading: string; readonly text: string }
export type ImageName = 'office' | 'gate' | 'changes' | 'product';
export interface Download { readonly kind: 'windows' | 'mac' | 'linux' | 'other'; readonly file: string; readonly size: string; readonly hash: string }
export interface Site {
  readonly levels: readonly { readonly id: string; readonly name: string; readonly text: string; readonly jobs: number; readonly stages: readonly { readonly name: string; readonly on: boolean }[] }[]; readonly version: string; readonly downloads: readonly Download[]; readonly install: string; readonly onNpm: boolean; readonly contact: string;
  /** True in the preview, where a file cannot be downloaded. */
  readonly preview: boolean;
  readonly logo: string;
  readonly images: Readonly<Record<ImageName, string>>;
  readonly pages: readonly DocPage[];
  readonly search: readonly SearchEntry[];
}
export type Lang = 'sh' | 'ts' | 'py' | 'json' | 'text';
