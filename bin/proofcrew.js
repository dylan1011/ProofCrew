#!/usr/bin/env node
import { ERRORS, ProofCrewError } from '../src/errors.js';
import { main } from '../src/cli.js';
import { cleanLine } from '../src/logger.js';

main(process.argv.slice(2)).then(
  (code) => { process.exitCode = code ?? 0; },
  (error) => {
    const known = error instanceof ProofCrewError;
    const code = known ? error.code : 'PC500';
    process.stderr.write(`\nError ${code}: ${cleanLine(String(error?.message ?? error))}\nMore help: proofcrew explain ${code}\n`);
    // The place in the code helps only when the problem is not known.
    if (!known) process.stderr.write(`\n${cleanLine(String(error?.stack ?? error))}\n`);
    process.exitCode = ERRORS[code].exit;
  },
);
