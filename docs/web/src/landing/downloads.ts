import type { System } from '../lib/platform.ts';

export type Kind = 'windows' | 'mac' | 'linux' | 'other';
export interface Guide { readonly id: Kind; readonly name: string; readonly format: string; readonly fits: string; readonly steps: readonly string[]; readonly warning?: string; readonly code?: (file: string) => string }

/** What to do after the download, for every file. */
export const GUIDES: readonly Guide[] = [
  { id: 'windows', name: 'Windows', format: '.exe', fits: 'Windows 11, or Windows 10 version 2004 and newer', steps: ['Open the downloaded file.', 'Answer yes to its questions. It prepares WSL2, the small Linux inside Windows, and puts ProofCrew into it. You restart one time if WSL2 is new.', 'After that, open ProofCrew from the Start menu.'], warning: 'Windows shows “Windows protected your PC”, because the file has no paid signature yet. Compare the SHA-256 on this page. If it is the same, choose More info, then Run anyway.' },
  { id: 'mac', name: 'Mac', format: '.zip', fits: 'macOS 12 and newer, Apple chip and Intel', steps: ['Open the downloaded file, and move ProofCrew to your Applications folder.', 'Open ProofCrew. If Node.js is missing, it shows you where to get it.', 'The setup asks a few questions in the Terminal. Then open ProofCrew again.'], warning: 'macOS says that it cannot check the app, because it has no paid signature yet. Compare the SHA-256 on this page. If it is the same, open System Settings, then Privacy & Security, and choose Open Anyway.' },
  { id: 'linux', name: 'Ubuntu and Debian', format: '.deb', fits: 'Ubuntu 24.04, Debian 12 and newer', steps: ['Open a terminal in your download folder and run this command. It also installs Node.js, Git and the sandbox.', 'Then open ProofCrew from your applications, or run proofcrew setup.'], code: (file) => `sudo apt install ./${file}` },
  { id: 'other', name: 'Other Linux and Codespaces', format: '.tgz', fits: 'Every system with Node.js 18 and npm', steps: ['Install Git, bubblewrap and socat with the package manager of your system.', 'Then run this command in the folder with the file.'], code: (file) => `npm install -g ./${file}\nproofcrew setup` },
];

/** A phone gets no file, because ProofCrew needs a computer. */
export const kindOf = (system: System): Kind | null => (system === 'phone' ? null : system);
