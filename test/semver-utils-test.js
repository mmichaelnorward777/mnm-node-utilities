import getUtilities from '../index.js';
import TestRunner from './test-runner.js';

const runner = new TestRunner();
const utils = getUtilities({});
const { parseVersion, compareVersions, satisfiesRange, coerceVersion, incrementVersion } = utils;

function assertEqual(actual, expected, msg = "") {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(`${msg ? msg + ": " : ""}Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`);
    }
}
const ok = (name, actual, expected) => runner.it(name, () => assertEqual(actual, expected));
const sat = (version, range, expected) => runner.it(`sat ${version} ∈ ${JSON.stringify(range)} → ${expected}`, () => {
    const r = satisfiesRange(version, range);
    assertEqual(r.statusOk, true, "range must parse");
    assertEqual(r.satisfied, expected);
});

// ---------------------------------------------------------------- parse

runner.describe('Semver: parse', () => {
    runner.it('full version with prerelease and build', () => {
        const r = parseVersion('1.2.3-beta.1+build.5');
        assertEqual(r.statusOk, true);
        assertEqual(r.version, '1.2.3-beta.1');
        assertEqual(r.major, 1); assertEqual(r.minor, 2); assertEqual(r.patch, 3);
        assertEqual(r.prerelease, ['beta', '1']);
        assertEqual(r.build, ['build', '5']);
    });
    runner.it('optional leading v accepted, normalized away', () => {
        assertEqual(parseVersion('v1.2.3').version, '1.2.3');
        assertEqual(parseVersion('=1.2.3').version, '1.2.3');
    });
    runner.it('numeric identifiers stored as strings on the envelope', () => {
        assertEqual(parseVersion('1.0.0-alpha.1').prerelease, ['alpha', '1']);
    });
    runner.it('leading zeros rejected (core and prerelease)', () => {
        assertEqual(parseVersion('1.02.3').statusOk, false);
        assertEqual(parseVersion('1.0.0-01').statusOk, false);
        assertEqual(parseVersion('01.0.0').statusOk, false);
    });
    runner.it('alphanumeric identifier with leading zero allowed', () => {
        assertEqual(parseVersion('1.0.0-0a').statusOk, true);
    });
    runner.it('garbage rejected, never throws', () => {
        for (const bad of ['', '1.2', 'x.y.z', '1.2.3.4', '1.2.3-', '1.2.3+', ' ', null, undefined, {}, []]) {
            assertEqual(parseVersion(bad).statusOk, false, `parseVersion(${JSON.stringify(bad)})`);
        }
    });
});

// ---------------------------------------------------------------- precedence

runner.describe('Semver: precedence (spec §11)', () => {
    // Canonical table, strictly increasing:
    const order = ["1.0.0-alpha", "1.0.0-alpha.1", "1.0.0-alpha.beta", "1.0.0-beta",
                   "1.0.0-beta.2", "1.0.0-beta.11", "1.0.0-rc.1", "1.0.0"];
    runner.it('canonical prerelease chain is strictly increasing', () => {
        for (let i = 0; i < order.length - 1; i++) {
            assertEqual(compareVersions(order[i], order[i + 1]).result, -1, `${order[i]} < ${order[i + 1]}`);
            assertEqual(compareVersions(order[i + 1], order[i]).result, 1, `${order[i + 1]} > ${order[i]}`);
        }
    });
    runner.it('numeric core compare + equality', () => {
        assertEqual(compareVersions('2.0.0', '1.9.9').result, 1);
        assertEqual(compareVersions('1.0.0', '1.0.0').result, 0);
        assertEqual(compareVersions('1.10.0', '1.9.0').result, 1);
    });
    runner.it('release outranks its own prerelease', () => {
        assertEqual(compareVersions('1.0.0', '1.0.0-rc.1').result, 1);
    });
    runner.it('numeric prerelease ids compare by value, alnum by ASCII, numeric < alnum', () => {
        assertEqual(compareVersions('1.0.0-2', '1.0.0-11').result, -1);
        assertEqual(compareVersions('1.0.0-alpha', '1.0.0-beta').result, -1);
        assertEqual(compareVersions('1.0.0-1', '1.0.0-alpha').result, -1);
    });
    runner.it('longer identifier set outranks its prefix', () => {
        assertEqual(compareVersions('1.0.0-alpha.1', '1.0.0-alpha').result, 1);
    });
    runner.it('build metadata is ignored (spec §11)', () => {
        assertEqual(compareVersions('1.0.0+build.1', '1.0.0+build.2').result, 0);
        assertEqual(compareVersions('1.0.0', '1.0.0+meta').result, 0);
    });
    runner.it('invalid inputs → statusOk:false, never throws', () => {
        assertEqual(compareVersions(null, undefined).statusOk, false);
        assertEqual(compareVersions('1.0.0', 'nope').statusOk, false);
    });
});

// ---------------------------------------------------------------- ranges

runner.describe('Semver: caret ranges (incl. ^0.x special cases)', () => {
    sat('1.8.9', '^1.2.3', true);
    sat('2.0.0', '^1.2.3', false);
    sat('1.2.2', '^1.2.3', false);
    sat('1.2.4-beta', '^1.2.3', false);          // prerelease excluded by tuple rule
    sat('1.2.3-beta.3', '^1.2.3-beta.2', true);  // same-tuple prerelease comparator allows it
    sat('0.2.9', '^0.2.3', true);
    sat('0.3.0', '^0.2.3', false);
    sat('0.0.3', '^0.0.3', true);
    sat('0.0.4', '^0.0.3', false);
    sat('0.0.9', '^0.0', true);
    sat('0.1.0', '^0.0', false);
    sat('0.0.9', '^0.x', true);
    sat('1.0.0', '^0.x', false);
    sat('1.9.9', '^1.x', true);
    sat('2.0.0', '^1.x', false);
});

runner.describe('Semver: tilde ranges', () => {
    sat('1.2.9', '~1.2.3', true);
    sat('1.3.0', '~1.2.3', false);
    sat('1.2.0', '~1.2', true);
    sat('1.9.9', '~1', true);
    sat('2.0.0', '~1', false);
    sat('0.2.9', '~0.2.3', true);
    sat('0.3.0', '~0.2.3', false);
});

runner.describe('Semver: x-ranges and operators', () => {
    sat('1.2.7', '1.2.x', true);
    sat('1.3.0', '1.2.x', false);
    sat('1.9.9', '1.x', true);
    sat('1.2.3', '*', true);
    sat('0.0.0', '', true);
    sat('1.2.3-beta', '*', false);               // prerelease never matches *
    sat('1.2.0', '>=1.2', true);
    sat('1.2.9', '>1.2', false);
    sat('1.3.0', '>1.2', true);
    sat('1.2.9', '<=1.2', true);
    sat('1.3.0', '<=1.2', false);
    sat('1.2.0-rc', '<1.2', false);
    sat('1.2.3', '=1.2.3', true);
    sat('1.2.3+meta', '=1.2.3', true);           // build ignored in matching
    sat('2.0.0', '<*', false);                   // <x matches nothing
});

runner.describe('Semver: hyphen ranges, AND, unions', () => {
    sat('1.2.0', '1.2 - 2.3.4', true);
    sat('1.1.9', '1.2 - 2.3.4', false);
    sat('2.3.4', '1.2 - 2.3.4', true);
    sat('2.3.9', '1.2.3 - 2.3', true);
    sat('2.4.0', '1.2.3 - 2.3', false);
    sat('2.9.9', '1 - 2', true);
    sat('3.0.0', '1 - 2', false);
    sat('1.5.0', '>=1.2.3 <1.6.0', true);
    sat('1.6.1', '>=1.2.3 <1.6.0', false);
    sat('1.5.0', '^1.2.3 || ^2.0.0', true);
    sat('2.5.0', '^1.2.3 || ^2.0.0', true);
    sat('3.0.0', '^1.2.3 || ^2.0.0', false);
});

runner.describe('Semver: prerelease tuple rule', () => {
    sat('1.2.3-beta', '>=1.2.3-alpha <1.3.0', true);   // same-tuple pre comparator admits it
    sat('1.2.4-beta', '>=1.2.3-alpha <2.0.0', false);  // different tuple → excluded
    sat('2.0.0-alpha', '^1.2.3', false);               // upper <2.0.0-0 is same-tuple but alpha > 0
    sat('0.0.1-a', '^0.0.1-a', true);
});

runner.describe('Semver: fail-closed inputs', () => {
    for (const bad of ['not-a-range', '1.x.3', '>=1.2-beta', '^x.2', '1 - ', '- 2', '>', '^^1.0.0']) {
        runner.it(`range ${JSON.stringify(bad)} → statusOk:false`, () => {
            const r = satisfiesRange('1.0.0', bad);
            assertEqual(r.statusOk, false);
        });
    }
    runner.it('invalid version → statusOk:false', () => {
        assertEqual(satisfiesRange('1.2', '*').statusOk, false);
    });
});

// ---------------------------------------------------------------- coerce

runner.describe('Semver: coerce', () => {
    ok('coerce "v2" → 2.0.0', coerceVersion('v2').version, '2.0.0');
    ok('coerce "version 1.2" → 1.2.0', coerceVersion('version 1.2').version, '1.2.0');
    ok('coerce full keeps prerelease', coerceVersion('2.2.3-rc.2').version, '2.2.3-rc.2');
    ok('coerce partial drops prerelease', coerceVersion('1.2-beta').version, '1.2.0');
    ok('coerce strips leading zeros', coerceVersion('01.2.3').version, '1.2.3');
    ok('coerce 4-part takes first 3', coerceVersion('1.2.3.4').version, '1.2.3');
    ok('coerce number input', coerceVersion(1.2).version, '1.2.0');
    ok('coerce build dropped', coerceVersion('1.2.3+build.9').version, '1.2.3');
    ok('coerce nothing found', coerceVersion('abc').statusOk, false);
    ok('coerce null', coerceVersion(null).statusOk, false);
});

// ---------------------------------------------------------------- increment

runner.describe('Semver: increment (node-semver inc semantics)', () => {
    ok('major', incrementVersion('1.2.3', 'major').version, '2.0.0');
    ok('minor', incrementVersion('1.2.3', 'minor').version, '1.3.0');
    ok('patch', incrementVersion('1.2.3', 'patch').version, '1.2.4');
    ok('major on prerelease drops pre without bump', incrementVersion('1.2.3-beta', 'major').version, '1.0.0');
    ok('patch on prerelease drops pre without bump', incrementVersion('1.2.3-beta', 'patch').version, '1.2.3');
    ok('prerelease from release (no id)', incrementVersion('1.2.3', 'prerelease').version, '1.2.4-0');
    ok('prerelease from release (id)', incrementVersion('1.2.3', 'prerelease', { identifier: 'beta' }).version, '1.2.4-beta.0');
    ok('prerelease same id bumps number', incrementVersion('1.2.4-beta.0', 'prerelease', { identifier: 'beta' }).version, '1.2.4-beta.1');
    ok('bare id gets counter appended', incrementVersion('1.2.3-beta', 'prerelease', { identifier: 'beta' }).version, '1.2.3-beta.0');
    ok('different id restarts counter', incrementVersion('1.2.3-beta.1', 'prerelease', { identifier: 'alpha' }).version, '1.2.3-alpha.0');
    ok('positional identifier string accepted', incrementVersion('1.2.3', 'prerelease', 'beta').version, '1.2.4-beta.0');
    ok('premajor with id', incrementVersion('1.2.3', 'premajor', { identifier: 'beta' }).version, '2.0.0-beta.0');
    ok('preminor no id', incrementVersion('1.2.3', 'preminor').version, '1.3.0-0');
    ok('prepatch bumps then tags', incrementVersion('1.2.3-beta.1', 'prepatch', { identifier: 'rc' }).version, '1.2.4-rc.0');
    ok('build metadata dropped on inc', incrementVersion('1.2.3+build.7', 'patch').version, '1.2.4');
    ok('bad release → statusOk:false', incrementVersion('1.2.3', 'nope').statusOk, false);
    ok('bad identifier → statusOk:false', incrementVersion('1.2.3', 'prerelease', 'bad tag!').statusOk, false);
    ok('bad version → statusOk:false', incrementVersion('1.2', 'patch').statusOk, false);
});

runner.end();
