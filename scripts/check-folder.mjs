// Stops setup early when the folder would cause trouble, with a plain explanation.
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const stop = (text) => {
  console.log(`\n${text}\n${root}\n\nMove the SafeS360 folder to a simple place, for example C:\\SafeS360, and run SETUP.bat again.\n`);
  process.exit(1);
};
if (/[^\x20-\x7e]/.test(root)) stop('The folder path contains letters that some parts cannot use (for example Cyrillic):');
if (/[&^%!"]/.test(root)) stop('The folder path contains a special character (& ^ % !):');
if (root.length > 110) stop('The folder path is too long:');
if (/onedrive/i.test(root)) stop('The folder is inside OneDrive, which would upload and lock the database files:');
