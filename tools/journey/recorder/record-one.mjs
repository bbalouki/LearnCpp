// Reads C++ source from standard input and writes the recording to standard output.
import { record } from './record.mjs';

const parts = [];
for await (const part of process.stdin) parts.push(part);
try {
  process.stdout.write(JSON.stringify(record(Buffer.concat(parts).toString('utf8').replace(/\r/g, ''), process.argv[2])));
} catch (error) {
  // Messages of the tools can hold the path of the work folder, which nobody needs to see.
  process.stderr.write(error.message.replaceAll(process.argv[2], '').replace(/^\\/gm, ''));
  process.exitCode = 1;
}
