// src/utils/index.js

import getNodeUtils from './node-utils.js';
import getGeneralUtils from './general-utils.js';
import getJsonUtils from './json-utils.js';
import getFileSystemUtils from './file-system-utils.js';
import getDateUtils from './date-utils.js';
import getObjectArrayUtils from './objects-array-utils.js';
import getStringUtils from './string-utils.js';
import getUrlUtils from './url-utils.js';
import getHashUtils from './hash-utils.js';
import getNetworkUtils from './network-utils.js';
import getGitUtils from './git-utils.js';
import getStatsUtils from './stats-utils.js';
import getDataUtils from './data-utils.js';
import getSemverUtils from './semver-utils.js';
import getNumberUtils from './number-utils.js';
import getTableUtils from './table-utils.js';
import getColorUtils from './color-utils.js';
import getJwtUtils from './jwt-utils.js';
// The MCP tool-descriptor layer now lives with the MCP server (moved out of the
// repo root on 2026-12-14); re-exported here so the documented host contract
// `import { getMcpTools } from 'mnm-node-utilities'` keeps working.
import getMcpToolsFn from './mcp/tools/secondary-all-tools.js';

import initializeCallbackRegistryFn from './callbacks-registry.js';

export const getMcpTools = getMcpToolsFn;

export const initializeCallbackRegistry = initializeCallbackRegistryFn;

export default function getUtilities(config)  {

    /* 
        const sampleUserPath = [
            {
                path : "E:/apps/npm-packages/mnm-node-utilities/test/sample-directory",
                permissions : "rwdx",
            }
        ] 
    */

    const { userAllowedPaths, networkAllowedHosts } = config || {};
    const fileSystemUtils = getFileSystemUtils({userAllowedPaths});
    const dateUtils = getDateUtils();
    const stringUtils =  getStringUtils();
    const urlUtils = getUrlUtils();
    const generalUtils = getGeneralUtils();

    const { writeFileSync, fileExists, writeFile, readFile, mkdirSync, createDirPath, checkDirPathPermissions, getUserAllowedPaths } = fileSystemUtils;
    const { toUrl, toNormalString } = stringUtils;
    const { objectToDotNotation } = urlUtils;
    const { moderator, slowDown, waitForCondition } = generalUtils;

    const jsonUtils = getJsonUtils({ writeFileSync, fileExists, writeFile, readFile, mkdirSync });
    const nodeUtils = getNodeUtils({ checkDirPathPermissions, getUserAllowedPaths });
    const objectArrayUtils = getObjectArrayUtils({ toNormalString, objectToDotNotation });
    const hashUtils = getHashUtils({ checkDirPathPermissions });
    const networkUtils = getNetworkUtils({ networkAllowedHosts });
    const gitUtils = getGitUtils({ checkDirPathPermissions });
    const statsUtils = getStatsUtils();
    const dataUtils = getDataUtils();
    const semverUtils = getSemverUtils();
    const numberUtils = getNumberUtils();
    const tableUtils = getTableUtils();
    const colorUtils = getColorUtils();
    const jwtUtils = getJwtUtils();



    return {
        ...fileSystemUtils,
        ...dateUtils,
        ...stringUtils,
        ...urlUtils,
        ...generalUtils,
        ...jsonUtils,
        ...nodeUtils,
        ...objectArrayUtils,
        ...hashUtils,
        ...networkUtils,
        ...gitUtils,
        ...statsUtils,
        ...dataUtils,
        ...semverUtils,
        ...numberUtils,
        ...tableUtils,
        ...colorUtils,
        ...jwtUtils,
    }

}
