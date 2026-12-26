// Shared release version validation and deliberately explicit version bumps.
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const versionFile = path.join(__dirname, '..', 'version.json');
const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const maxCode = 2100000000;

function validate(version) {
  if (!version || typeof version.name !== 'string' || !semver.test(version.name) ||
      !Number.isInteger(version.code) || version.code < 1 || version.code > maxCode) {
    throw new Error('Invalid version: use X.Y.Z and an integer Android versionCode (1..2100000000).');
  }
  return { name: version.name, code: version.code };
}

function compareVersions(left, right) {
  const a = left.split('.').map(BigInt);
  const b = right.split('.').map(BigInt);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
  }
  return 0;
}

function nextVersion(current, name) {
  const valid = validate(current);
  if (typeof name !== 'string' || !semver.test(name) ||
      compareVersions(name, valid.name) <= 0) {
    throw new Error('The new version must be strictly newer (X.Y.Z).');
  }
  return validate({ name, code: valid.code + 1 });
}

function releaseContext(version, env) {
  const { name, code } = validate(version);
  const tag = 'v' + name;
  if (env.GITHUB_REF_TYPE === 'tag') {
    if (env.GITHUB_REF_NAME !== tag) throw new Error('Tag does not match version.json.');
    return { version: name, code, tag, mode: 'tag' };
  }
  if (env.GITHUB_EVENT_NAME === 'push' && env.GITHUB_REF === 'refs/heads/main' &&
      env.REQUEST_MESSAGE === 'Release ' + tag) {
    return { version: name, code, tag, mode: 'commit' };
  }
  throw new Error('Release requires a matching version tag or the exact main commit message Release ' + tag + '.');
}

function assertNewer(previous, current) {
  const a = validate(previous);
  const b = validate(current);
  if (compareVersions(b.name, a.name) <= 0 || b.code <= a.code) {
    throw new Error('Both version name and Android versionCode must increase.');
  }
}

function main(args, env) {
  const current = validate(JSON.parse(fs.readFileSync(versionFile, 'utf8')));
  if (args[0] === 'show' && args.length === 1) {
    console.log(JSON.stringify(current));
  } else if (args[0] === 'prepare' && args.length === 2) {
    const next = nextVersion(current, args[1]);
    fs.writeFileSync(versionFile, JSON.stringify(next, null, 2) + '\n');
    console.log('Prepared v' + next.name + ' (Android code ' + next.code + '). No commit or tag was created.');
  } else if (args[0] === 'check-release' && args.length === 1) {
    const context = releaseContext(current, env);
    if (env.GITHUB_OUTPUT) {
      fs.appendFileSync(env.GITHUB_OUTPUT, Object.entries(context)
        .map(([key, value]) => key + '=' + value + '\n').join(''));
    }
    console.log(JSON.stringify(context));
  } else if (args[0] === 'check-newer' && args.length === 2) {
    assertNewer(JSON.parse(fs.readFileSync(args[1], 'utf8')), current);
    console.log('Version and versionCode increased.');
  } else {
    throw new Error('Usage: node scripts/version.cjs show | prepare X.Y.Z | check-release | check-newer OLD_JSON_FILE');
  }
}

if (require.main === module) {
  try { main(process.argv.slice(2), process.env); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}

module.exports = { validate, compareVersions, nextVersion, releaseContext, assertNewer };
