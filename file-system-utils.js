import * as fs from "fs";
import * as path from "path";
import * as os from 'os';
import getSafeWritablePaths from "./helpers/get-safe-writable-paths.js";

export default function getFileSystemUtils({userAllowedPaths})    {

    userAllowedPaths = Array.isArray(userAllowedPaths) ? userAllowedPaths : [];

    function isFileNsVersion(p) {
        try {
            const stats = fs.statSync(p);
            return stats.isFile();
        } catch (err) {
            return false;
        }
    }

    function isDirectoryNsVersion(p) {
        try {
            const stats = fs.statSync(p);
            return stats.isDirectory();
        } catch (err) {
            return false;
        }
    }

    function getParentDirNsVersion(filePath) {
        return path.dirname(filePath);
    }

    function setUserFsPermissions(userAllowedPaths = []) {

        
        /* 
            if string of dirPaths, defaults to read only in the userFileSystemPermissions;
            fsPermissionsConfig = [...dirPaths]
            fsPermissionsConfig = [
                {
                    path : string of dirPath
                    permissions : string // "rwdx" read/write/delete/execute
                },
            ]
        
        */

        if(!userAllowedPaths.length)  {
            userAllowedPaths = getSafeWritablePaths().map(item => {
                return {
                    path : item.path,
                    permissions : "rwdx", // auto-detected safe writable paths get full permissions
                }
            });
        }

        const userFileSystemPermissions = new Map();

        for(let pathItem of userAllowedPaths)   {
            let obj = {},
                readPermission = false,
                writePermission = false,
                deletePermission = false,
                executePermission = false,
                dirPath = null;

            if(typeof pathItem === "string")    {
                let absolutePath = path.resolve(pathItem).replace(/\\/g, "/");
                if(isDirectoryNsVersion(absolutePath))   {
                    dirPath = absolutePath;
                    readPermission = true;
                } else  {
                    obj = false;
                }
            } else if(typeof pathItem === "object") {
                let absolutePath = path.resolve(pathItem.path).replace(/\\/g, "/");
                if(isDirectoryNsVersion(absolutePath))   {
                    dirPath = absolutePath;
                    let permissions = typeof pathItem.permissions === "string" ? pathItem.permissions : "";
                    readPermission = permissions.includes("r");
                    writePermission = permissions.includes("w");
                    deletePermission = permissions.includes("d");
                    executePermission = permissions.includes("x");
                } else  {
                    obj = false;
                }
                
            } else  {
                obj = false;
            }

            if(obj)    {
                Object.defineProperties(obj, {
                    "path" : {
                        value : dirPath,
                        enumerable : true, 
                        writable : false,
                        configurable : false,
                    },
                    "read" : {
                        value : readPermission,
                        enumerable : true, 
                        writable : false,
                        configurable : false,
                    },
                    "write" : {
                        value : writePermission,
                        enumerable : true, 
                        writable : false,
                        configurable : false,
                    },
                    "delete" : {
                        value : deletePermission,
                        enumerable : true, 
                        writable : false,
                        configurable : false,
                    },
                    "execute" : {
                        value : executePermission,
                        enumerable : true, 
                        writable : false,
                        configurable : false,
                    }
                });

                userFileSystemPermissions.set(dirPath, obj)
            }
            
        }

        return userFileSystemPermissions;

    }

    /* 

        fileSystemPermissionsConfig array of strings or array of objects,

    */
    const userFileSystemPermissions = setUserFsPermissions(userAllowedPaths); // returns a map of the user file permissions

    function getUserAllowedPathsByPermissionType(permissionType = "read")   {
        return Array.from(userFileSystemPermissions.values()).filter(item => item[permissionType]);

    }

    function getUserAllowedPaths()  {
        return Array.from(userFileSystemPermissions.values());
    }

    function isPathContained(parentPath, targetPath, permissionType) {
        
        const normalize = (p) => {
            const resolved = path.resolve(p).replace(/\\/gi, "/");
            // Windows paths are case-insensitive; compare case-insensitively there.
            return process.platform === "win32" ? resolved.toLowerCase() : resolved;
        };

        const resolvedParent = normalize(parentPath);
        const resolvedTarget = normalize(targetPath);

        // Exact match
        if (resolvedTarget === resolvedParent) {
            return true;
        }
        // Child path match (boundary-safe: "F:/foo" must NOT contain "F:/foobar")
        const parentPrefix = resolvedParent.endsWith("/") ? resolvedParent : `${resolvedParent}/`;
        return resolvedTarget.startsWith(parentPrefix);
    }

    function getUserFsPermission(dirPath, permissionType)   {
        const absoluteDirPath = path.resolve(dirPath);
        const userAllowedPaths = getUserAllowedPaths();

        return userAllowedPaths.find(({ path: allowedPath }) => {
            try {
                return isPathContained(
                    allowedPath,
                    absoluteDirPath,
                    permissionType
                );
            } catch {
                return false;
            }
        });

    }

    function getDeniedError()   {
        throw new Error("Denied Access Error");
    }

    function checkDirPathPermissions(dirPath, permissionType = "read")   {

        if(!permissionType) {
            return false;
        }
        
        let foundUserFsPermission = getUserFsPermission(dirPath, permissionType);

        if(!foundUserFsPermission)    {
            return false;
        }

        return foundUserFsPermission[permissionType];

    }
    
        
    const mimeTypes = {
        "aac": "audio/aac",
        "abw": "application/x-abiword",
        "arc": "application/x-freearc",
        "avi": "video/x-msvideo",
        "azw": "application/vnd.amazon.ebook",
        "bin": "application/octet-stream",
        "bmp": "image/bmp",
        "bz": "application/x-bzip",
        "bz2": "application/x-bzip2",
        "cda": "application/x-cdf",
        "csh": "application/x-csh",
        "css": "text/css",
        "csv": "text/csv",
        "doc": "application/msword",
        "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "eot": "application/vnd.ms-fontobject",
        "epub": "application/epub+zip",
        "gz": "application/gzip",
        "gif": "image/gif",
        "html": "text/html",
        "htm": "text/html",
        "ico": "image/vnd.microsoft.icon",
        "ics": "text/calendar",
        "jar": "application/java-archive",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "js": "text/javascript",
        "json": "application/json",
        "jsonld": "application/ld+json",
        "mid": "audio/midi",
        "midi": "audio/midi",
        "mjs": "text/javascript",
        "mp3": "audio/mpeg",
        "mp4": "video/mp4",
        "mpeg": "video/mpeg",
        "mpkg": "application/vnd.apple.installer+xml",
        "odp": "application/vnd.oasis.opendocument.presentation",
        "ods": "application/vnd.oasis.opendocument.spreadsheet",
        "odt": "application/vnd.oasis.opendocument.text",
        "oga": "audio/ogg",
        "ogv": "video/ogg",
        "ogx": "application/ogg",
        "opus": "audio/opus",
        "otf": "font/otf",
        "png": "image/png",
        "pdf": "application/pdf",
        "php": "application/x-httpd-php",
        "ppt": "application/vnd.ms-powerpoint",
        "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "rar": "application/vnd.rar",
        "rtf": "application/rtf",
        "sh": "application/x-sh",
        "svg": "image/svg+xml",
        "swf": "application/x-shockwave-flash",
        "tar": "application/x-tar",
        "tif": "image/tiff",
        "tiff": "image/tiff",
        "ts": "video/mp2t",
        "ttf": "font/ttf",
        "txt": "text/plain",
        "vsd": "application/vnd.visio",
        "wav": "audio/wav",
        "weba": "audio/webm",
        "webm": "video/webm",
        "webp": "image/webp",
        "woff": "font/woff",
        "woff2": "font/woff2",
        "xhtml": "application/xhtml+xml",
        "xls": "application/vnd.ms-excel",
        "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "xml": "application/xml",
        "xul": "application/vnd.mozilla.xul+xml",
        "zip": "application/zip",
        "3gp": "video/3gpp",
        "3g2": "video/3gpp2",
        "7z": "application/x-7z-compressed"
    };

    function baseName(fileName, ...args) {

        if(isFileNsVersion(fileName) || isDirectoryNsVersion(fileName)) {
            if(!checkDirPathPermissions(fileName, "read")) {
                getDeniedError();
                return;
            }
        }

        return path.basename(fileName, ...args);
    }

    function fileExists(fileName) {
        if(!checkDirPathPermissions(fileName, "read")) {
            getDeniedError();
            return;
        }
        return fs.existsSync(fileName);
    }

    function isFile(p) {
        if(!checkDirPathPermissions(p, "read")) {
            getDeniedError();
            return;
        }

        try {
            const stats = fs.statSync(p);
            return stats.isFile();
        } catch (err) {
            return false;
        }
    }

    function isDirectory(dirPath) {
        if(!checkDirPathPermissions(dirPath, "read")) {
            getDeniedError();
            return;
        }
        try {
            const stats = fs.statSync(dirPath);
            return stats.isDirectory();
        } catch (err) {
            return false;
        }
    }

    function getParentDir(filePath) {
        if(!checkDirPathPermissions(filePath, "read")) {
            getDeniedError();
            return;
        }
        return path.dirname(filePath) || null;
    }

    function getFileExt(filePath) {
        return path.extname(filePath);
    }

    async function readdir(dirPath, options = { encoding: "utf8" }) {

        if(!checkDirPathPermissions(dirPath, "read")) {
            getDeniedError();
            return;
        }

        let reason = null,
            data = await fs.promises.readdir(dirPath, options).catch(err => reason = err.message);
        return !reason && data ? {
            status: "success",
            result: true,
            message: `We have successfully retrieved the data from the directory : ${dirPath}`,
            data,
        } : {
            status: "failed",
            result: false,
            message: `We have encountered problems with retriving the files inside this directory : ${dirPath}`,
            reason,
        };
    }

    function readdirSync(dirPath, options = { encoding: "utf8" }) {

        if(!checkDirPathPermissions(dirPath, "read")) {
            getDeniedError();
            return;
        }

        try {
            let data = fs.readdirSync(dirPath, options);
            return {
                status: "success",
                result: true,
                message: `We have successfully retrieved the data from the directory : ${dirPath}`,
                data,
            }
        } catch (err) {
            return {
                status: "failed",
                result: false,
                message: `We have encountered problems with retriving the files inside this directory : ${dirPath}`,
                reason: err.message,
            }
        }
    }

    async function mkdir(dirPath, options = { recursive: true }) {

        if(!checkDirPathPermissions(dirPath, "write")) {
            getDeniedError();
            return;
        }

        try {
            let result = await fs.promises.mkdir(dirPath, options);
            // Verify creation without a second permission round-trip (write-only grants are valid here).
            if (!fs.existsSync(dirPath)) throw Error(`We are unsuccessful in creating the folder directory for "${dirPath}".`)
            return {
                status: "success",
                result: true,
                message: `We have successfully created the folder directory for "${dirPath}"`,
            }
        } catch (err) {
            return {
                status: "failed",
                result: false,
                message: err.message,
            }
        }
    }

    function mkdirSync(dirPath, options = { recursive: true }) {

        if(!checkDirPathPermissions(dirPath, "write")) {
            getDeniedError();
            return;
        }

        try {
            fs.mkdirSync(dirPath, options);
            return {
                status: "success",
                result: true,
                message: `We have successfully created the folder directory for "${dirPath}".`,
            };
        } catch (err) {
            return {
                status: "failed",
                result: false,
                message: `We are unsuccessful in creating the folder directory for "${dirPath}".`,
                reason: err.message,
            }
        }
    }

    async function deleteDir(dirPath, options = { recursive: true }) {

        if(!checkDirPathPermissions(dirPath, "delete")) {
            getDeniedError();
            return;
        }

        let reason = null;
        await fs.promises.rm(dirPath, options).catch(err => reason = err.message);
        return !reason ? {
            status: "success",
            result: true,
            message: `The directory : "${dirPath}",  was successfully deleted.`,
        } : {
            status: "failed",
            result: false,
            message: `We were unsuccessful in deleteng this directory : "${dirPath}."`,
            reason,
        };
    }

    function deleteDirSync(dirPath, options = { recursive: true }) {

        if(!checkDirPathPermissions(dirPath, "delete")) {
            getDeniedError();
            return;
        }

        try {
            fs.rmSync(dirPath, options);
            return {
                status: "success",
                result: true,
                message: `The directory : "${dirPath}",  was successfully deleted.`,
            };

        } catch (err) {
            return {
                status: "failed",
                result: false,
                message: `We were unsuccessful in deleteng this directory : "${dirPath}."`,
                reason: err.message,
            }
        }
    }

    async function readFile(filePath, options = { encoding: "utf8" }) {

        if(!checkDirPathPermissions(filePath, "read")) {
            getDeniedError();
            return;
        }

        let reason = null,
            data = await fs.promises.readFile(filePath, options).catch(err => reason = err.message);
        return !reason ? {
            result: true,
            status: "success",
            message: `We have retrieved the data from ${baseName(filePath)}.`,
            data,
        } : {
            result: false,
            status: "failed",
            message: `We weren't able to retrieve the datafrom ${baseName(filePath)}.`,
            reason,
        };
    }

    function readFileSync(filePath, options = { encoding: "utf8" }) {

        if(!checkDirPathPermissions(filePath, "read")) {
            getDeniedError();
            return;
        }

        try {
            let data = fs.readFileSync(filePath, options);
            return {
                result: true,
                status: "success",
                message: `We have successfully retrieved the data from ${baseName(filePath)}.`,
                data,
            };
        } catch (err) {
            return {
                result: false,
                status: "failed",
                message: `We were not able to retrieve the data from ${baseName(filePath)}.`,
                reason: err.message,
            };
        }
    }

    async function appendFile(filePath, data, options = { encoding: "utf8" }) {

        if(!checkDirPathPermissions(filePath, "write")) {
            getDeniedError();
            return;
        }

        let reason = null;
        await fs.promises.appendFile(filePath, data, options).catch(err => reason = err.message);
        return !reason ? {
            result: true,
            status: "success",
            message: `We have successfully appended the data to the file : ${baseName(filePath)}.`
        } : {
            result: false,
            status: "failed",
            message: `We were not successful in appending the data to the file : ${baseName(filePath)}.`,
            reason
        };
    }

    function appendFileSync(filePath, data, options = { encoding: "utf8" }) {

        if(!checkDirPathPermissions(filePath, "write")) {
            getDeniedError();
            return;
        }

        try {
            fs.appendFileSync(filePath, data, options);
            return {
                result: true,
                status: "success",
                message: `We have successfully appended the data to the file : ${baseName(filePath)}.`,
            }
        } catch (err) {
            return {
                result: false,
                status: "failed",
                message: `We were not successful in appending the data to the file : ${baseName(filePath)}.`,
                reason: err.message,
            }
        }
    }

    async function writeFile(filePath, data, options = { encoding: "utf8" }) {

        if(!checkDirPathPermissions(filePath, "write")) {
            getDeniedError();
            return;
        }

        let reason = null;
        await fs.promises.writeFile(filePath, data, options).catch(err => reason = err.message);
        return !reason ? {
            result: true,
            status: "success",
            message: `We have successfully written the data to the file : ${baseName(filePath)}.`
        } : {
            result: false,
            status: "failed",
            message: `We were not successful in writing the data to the file : ${baseName(filePath)}.`,
            reason
        };
    }

    function writeFileSync(filePath, data, options = { encoding: "utf8" }) {

        if(!checkDirPathPermissions(filePath, "write")) {
            getDeniedError();
            return;
        }

        try {
            fs.writeFileSync(filePath, data, options);
            return {
                result: true,
                status: "success",
                message: `We have successfully written the data to the file : ${baseName(filePath)}.`,
            }
        } catch (err) {
            return {
                result: false,
                status: "failed",
                message: `We were not successful in writing the data to the file : ${baseName(filePath)}.`,
                reason: err.message,
            }
        }
    }

    async function deleteFile(filePath) {

        if(!checkDirPathPermissions(filePath, "delete")) {
            getDeniedError();
            return;
        }

        try {
            let reason = null;
            await fs.promises.unlink(filePath).catch(err => reason = err.message);

            if (reason || fileExists(filePath)) {
                throw Error(`We weren't successful in deleting the file ${baseName(filePath)} : ${reason}`);
            }
            return {
                status: "successful",
                result: true,
                message: `We have successfully deleted the file : "${baseName(filePath)}"`
            }
        } catch (err) {
            return {
                status: "unchanged",
                result: false,
                message: err.message,
            };
        }
    }

    function deleteFileSync(filePath) {

        if(!checkDirPathPermissions(filePath, "delete")) {
            getDeniedError();
            return;
        }

        try {
            fs.unlinkSync(filePath);
            return {
                result: true,
                status: "success",
                message: `We have successfully deleted the file : "${filePath}"`
            }
        } catch (err) {
            return {
                result: false,
                status: "failed",
                message: `We weren't successful in deleting the file : ${filePath}`,
                reason: err.message,
            }
        }
    }

    async function getFileSize(filePath) {

        if(!checkDirPathPermissions(filePath, "read")) {
            getDeniedError();
            return;
        }

        if (!fs.existsSync(filePath)) {
            return false;
        }
        let stats = fs.statSync(filePath);
        return stats.size;
    }

    /*******************************
    ********************************
    * 
    * 
    * Advance File System methods;
    * 
    *
    ********************************
    *******************************/

    async function isFileEmpty(filePath, options = { encoding: "utf8" }) {

        if(!checkDirPathPermissions(filePath, "read")) {
            getDeniedError();
            return;
        }

        let { data } = await readFile(filePath, options);
        return data && data.length === 0 ? true : data && data.length ? false : true;
    }

    function isFileEmptySync(filePath, options = { encoding: "utf8" }) {

        if(!checkDirPathPermissions(filePath, "read")) {
            getDeniedError();
            return;
        }

        let { data } = readFileSync(filePath, options);
        return data && data.length === 0 ? true : data && data.length ? false : true;
    }

    async function isDirectoryEmpty(dirPath, options = { encoding: "utf8" }) {

        if(!checkDirPathPermissions(dirPath, "read")) {
            getDeniedError();
            return;
        }

        let { data } = await readdir(dirPath, options);
        return data && data.length === 0 ? true : data && data.length ? false : true;
    }

    function isDirectoryEmptySync(dirPath, options = { encoding: "utf8" }) {

        if(!checkDirPathPermissions(dirPath, "read")) {
            getDeniedError();
            return;
        }

        let { data } = readdirSync(dirPath, options);
        return data && data.length === 0 ? true : data && data.length ? false : true;
    }

    async function getAllFilesFromDirectory(dirPath, fileExt = null) {

        if(!checkDirPathPermissions(dirPath, "read")) {
            getDeniedError();
            return;
        }

        if (isDirectory(dirPath)) {
            let { data } = await readdir(dirPath);
            return data.filter(item => {
                let filePath = path.join(dirPath, item),
                    result = !fileExt ? true : path.extname(item) === fileExt;
                return isFile(filePath) && result;
            });
        }
    }

    function getAllFilesFromDirectorySync(dirPath, fileExt = null) {

        if(!checkDirPathPermissions(dirPath, "read")) {
            getDeniedError();
            return;
        }

        if (isDirectory(dirPath)) {
            let { data } = readdirSync(dirPath);
            return data.filter(item => {
                let filePath = path.join(dirPath, item),
                    result = !fileExt ? true : path.extname(item) === fileExt;
                return isFile(filePath) && result;
            });
        }
    }

    async function getAllDirsFromDirectory(dirPath) {

        if(!checkDirPathPermissions(dirPath, "read")) {
            getDeniedError();
            return;
        }

        if (isDirectory(dirPath)) {
            let { data } = await readdir(dirPath);
            return data.filter(item => {
                let directoryPath = path.join(dirPath, item);
                return isDirectory(directoryPath);
            });
        }
    }

    function getAllDirsFromDirectorySync(dirPath) {

        if(!checkDirPathPermissions(dirPath, "read")) {
            getDeniedError();
            return;
        }

        if (isDirectory(dirPath)) {
            let { data } = readdirSync(dirPath);
            return data.filter(item => {
                let directoryPath = path.join(dirPath, item);
                return isDirectory(directoryPath);
            });
        }
    }

    function getFileObject(filePath) {
        if(!checkDirPathPermissions(filePath, "read")) {
            
            getDeniedError();
            return;
        }

        let parentDir = getParentDir(filePath),
            file = path.basename(filePath);
        return isDirectory(filePath) ? {
            name: file,
            parentDir,
            fileType: "directory",
            path: filePath,
            includedFiles: [],
        } : {
            name: file.replace(path.extname(file), ""),
            parentDir,
            fileType: path.extname(file),
            path: filePath,
        }
    }

    async function getAllFilesRecursively(dirPath, excludedFolders = [], onProgress) {

        if(!checkDirPathPermissions(dirPath, "read")) {
            getDeniedError();
            return;
        }

        const report = progressReporter(onProgress);
        let allFiles = [],
            { data } = await readdir(dirPath);

        for (let item of data) {
            let filePath = path.join(dirPath, item)
            allFiles.push(getFileObject(filePath));
        }
        for (let file of allFiles) {
            report({ unit: isDirectory(file.path) ? "dir" : "file", phase: "scan", path: file.path });
            if (isDirectory(file.path) && !excludedFolders.includes(file.name)) {
                let files = await getAllFilesRecursively(file.path, excludedFolders, onProgress);
                file.includedFiles.push(...files);
            }
        }

        return allFiles;
    }

    function getAllFilesRecursivelySync(dirPath, excludedFolders = []) {

        if(!checkDirPathPermissions(dirPath, "read")) {
            getDeniedError();
            return;
        }

        let allFiles = [],
            { data } = readdirSync(dirPath);

        for (let item of data) {
            let filePath = path.join(dirPath, item)
            allFiles.push(getFileObject(filePath));
        }
        for (let file of allFiles) {
            if (isDirectory(file.path) && !excludedFolders.includes(file.name)) {
                let files = getAllFilesRecursivelySync(file.path, excludedFolders);
                file.includedFiles.push(...files);
            }
        }

        return allFiles;
    }

    async function deleteAllFilesInDirPath(dirPath, recursive = false, onProgress) {

        if(!checkDirPathPermissions(dirPath, "delete")) {
            getDeniedError();
            return;
        }

        const report = progressReporter(onProgress);
        let readDirResultObject = await readdir(dirPath),
            { data, result } = readDirResultObject,
            results = [],
            errorMessages = [];
        if (!result) {
            return readDirResultObject;
        }
        if (data.length) {
            for (let item of data) {
                let subPath = path.join(dirPath, item);
                if (isFile(subPath)) {
                    let { result, reason } = await deleteFile(subPath);
                    report({ unit: "file", phase: "delete", path: subPath });
                    results.push(result);
                    if (!result) {
                        errorMessages.push(`The file was not deleted : ${reason}.`);
                    }
                } else if (isDirectory(subPath) && recursive) {
                    let resultObject = await deleteAllFilesInDirPath(subPath, recursive, onProgress);
                    if (!resultObject.result) {
                        // surface nested failures so the overall result is not a false success
                        results.push(false);
                    }
                    if (resultObject.errorMessages) {
                        errorMessages.push(...resultObject.errorMessages);
                    }
                }
            }

            return results.every(res => res) ? {
                status: "success",
                message: recursive ? `We have successfully deleted all included files inside this directory : "${dirPath}", and also all files included in its subdirectories.` : `We have successfully removed all the included files inside this directory : "${dirPath}".`,
                result: true,
            } : {
                status: "failed",
                message: `We were not successful in removing all the files inside the directory :"${dirPath}"; Please refer to the recorded error messages we have included.`,
                result: false,
                errorMessages,
            };
        } else {
            return {
                status: "unchanged",
                result: true,
                message: `There are no files in this directory : ${dirPath}`,
            }
        }
    }

    async function deleteAllDirsInDirPath(dirPath, options = { recursive: true }, onProgress) {

        if(!checkDirPathPermissions(dirPath, "delete")) {
            getDeniedError();
            return;
        }

        const report = progressReporter(onProgress);
        let readDirResultObject = await readdir(dirPath),
            { data, result } = readDirResultObject,
            results = [],
            errorMessages = [];
        if (!result) {
            return readDirResultObject;
        }
        if (data.length) {
            for (let item of data) {
                let subPath = path.join(dirPath, item);
                if (isDirectory(subPath)) {
                    let { result, reason } = await deleteDir(subPath, options);
                    report({ unit: "dir", phase: "delete", path: subPath });
                    results.push(result);
                    if (!result) {
                        errorMessages.push(`The subdirectory path : ${subPath} was not deleted : ${reason}`);
                    }
                }
            }

            return results.every(res => res) ? {
                status: "success",
                message: `We have successfully deleted all directories in this ${dirPath}`,
                result: true,
            } : {
                status: "failed",
                message: `We were not successful in removing all the directories inside the directory :"${dirPath}"; Please refer to the recorded error messages we have included.`,
                result: false,
                errorMessages,
            };
        } else {
            return {
                status: "unchanged",
                result: true,
                message: `There are no directories in this directory : ${dirPath}`,
            }
        }
    }

    async function deleteAllInDirPath(dirPath, onProgress) {

        if(!checkDirPathPermissions(dirPath, "delete")) {
            getDeniedError();
            return;
        }

        let resultsObject = await deleteAllFilesInDirPath(dirPath, true, onProgress),
            resultsObject2 = await deleteAllDirsInDirPath(dirPath, { recursive: true }, onProgress),
            errorMessages = [...(resultsObject.errorMessages || []), ...(resultsObject2.errorMessages || [])],
            finalResult = resultsObject.result && resultsObject2.result ? {
                result: true,
                status: "success",
                message: `We have successfully deleted everything inside this directory : ${dirPath}`,
            } : {
                result: false,
                status: "failed",
                errorMessages,
            };

        return finalResult;
    }

    async function deleteAllEmptyFilesInDirectory(dirPath, recursive = false, onProgress) {

        if(!checkDirPathPermissions(dirPath, "delete")) {
            getDeniedError();
            return;
        }

        const report = progressReporter(onProgress);
        let resultObject = await readdir(dirPath),
            { data, result } = resultObject,
            results = [],
            errorMessages = []

        // if result is false; 
        // the error will be the fact that no file was found in the path provided.
        if (!result) {
            return resultObject;
        }
        if (data.length) {
            for (let item of data) {
                let filePath = path.join(dirPath, item),
                    fileIsEmpty = await isFileEmpty(filePath);
                if (isFile(filePath) && fileIsEmpty) {
                    let { result, reason } = await deleteFile(filePath);
                    report({ unit: "file", phase: "delete", path: filePath });
                    results.push(result);
                    if (!result) {
                        errorMessages.push(`The file was not deleted : ${reason}.`);
                    }
                } else if (isDirectory(filePath) && recursive) {
                    let resultsObject = await deleteAllEmptyFilesInDirectory(filePath, recursive, onProgress);
                    if (!resultsObject.result) {
                        // surface nested failures so the overall result is not a false success
                        results.push(false);
                        if (resultsObject.errorMessages) {
                            errorMessages.push(...resultsObject.errorMessages);
                        }
                    }
                }
            }

            return results.every(res => res) ? {
                status: "success",
                result: true,
                message: `We have successfully deleted all empty files${recursive ? ", and all other empty files inside the subdirectories" : ""} from this directory path : "${dirPath}".`
            } : {
                status: "failed",
                result: false,
                message: `We were not successful in removing all the empty files inside this directory : ${dirPath}. Please refer to the recorded error messages we have included.`,
                errorMessages,
            };

        } else {
            return {
                status: "unchanged",
                result: true,
                message: `There are no files in this directory : ${dirPath}.`,
            }
        }
    }

    async function deleteAllEmptyDirsInDirectory(dirPath, recursive = false, onProgress) {

        if(!checkDirPathPermissions(dirPath, "delete")) {
            getDeniedError();
            return;
        }

        const report = progressReporter(onProgress);
        let resultObject = await readdir(dirPath),
            { result, data } = resultObject,
            results = [],
            errorMessages = [];

        if (!result) {
            return resultObject;
        }
        if (data.length) {

            for (let item of data) {
                let filePath = /* `${dirPath}/${item}` */path.join(dirPath, item),
                    isEmpty = await isDirectoryEmpty(filePath);
                if (isDirectory(filePath)) {
                    if (isEmpty) {
                        let { result, reason, message } = await deleteDir(filePath, { recursive : true });
                        report({ unit: "dir", phase: "delete", path: filePath });
                        results.push(result);

                        if (!result) {
                            errorMessages.push(`${message}. ${reason}.`);
                        }
                    } else {
                        if (recursive) {
                            let resultsObject = await deleteAllEmptyDirsInDirectory(filePath, recursive, onProgress);
                            if (!resultsObject.result) {
                                // surface nested failures so the overall result is not a false success
                                results.push(false);
                                if (resultsObject.errorMessages) {
                                    errorMessages.push(...resultsObject.errorMessages);
                                }
                            }
                            if (await isDirectoryEmpty(filePath)) {
                                await deleteDir(filePath, { recursive });
                                report({ unit: "dir", phase: "delete", path: filePath });
                            }
                        }
                    }
                }
            }


            return results.every(res => res) ? {
                status: "success",
                result: true,
                message: `We have successfully deleted all empty directories${recursive ? ", and all other empty directories inside the subdirectories" : ""} from this directory path : "${dirPath}".`
            } : {
                status: "failed",
                result: false,
                message: `We were not successful in removing all the empty directories inside this directory path : ${dirPath}. Please refer to the recorded error messages we have included.`,
                errorMessages,
            };

        } else {
            return {
                status: "unchanged",
                result: true,
                message: `There are no files in this directory : ${dirPath}.`,
            }
        }
    }

    function getMimeType(file) {

        if(isFileNsVersion(file) || isDirectoryNsVersion(file))  {
            if(!checkDirPathPermissions(file, "read")) {
                getDeniedError();
                return;
            }

            if (isDirectory(file)) {
                throw Error("The argument provided is a directory path.")
            }
        
            let { fileType } = getFileObject(file);

            fileType = fileType.replace(".", "");

            return mimeTypes[fileType];

        } else  {
            if(file.split(".").length <= 1)    {
                throw Error("This function requires a file extension to identify the mime type.")
            }
            // file not existing, more like a query or verification
            let strArr = file.split("."),
                fileExt = strArr.pop();

            return fileExt.length ? mimeTypes[fileExt] : null;

        }

    }

    function getFileExtensionsByMimeType(mimeType) {
        return Object.keys(mimeTypes).filter(key => mimeTypes[key] === mimeType).map(item => `${item}`);
    }

    function getSpecifiedExt(url, fileExtensions) {

        if (fileExtensions.length > 1) {
            let foundExtensions = fileExtensions.filter(ext => url.includes(`.${ext}`));
            return foundExtensions.length >= 1 ? foundExtensions[0] : fileExtensions[0];
        } else {
            return fileExtensions[0];
        }
    }


    function normalizePathParts(pathParts) {
        const isWindows = process.platform === 'win32';
        // Handle both ["C:", "folder"] and "C:", "folder" call styles
        const parts = Array.isArray(pathParts) ? pathParts : [...pathParts];

        return parts.map((part, index) => {
            // Windows: Fix missing colon on drive letters (only first part)
            if (isWindows && index === 0 && /^[a-zA-Z]$/.test(part)) {
                return `${part}:`;
            }

            // Windows: Normalize any backslashes to forward slashes
            if (isWindows && typeof part === 'string') {
                return part.replace(/\\/g, "/");
            }

            // Unix: Ensure absolute paths start with "/" if not already
            if (!isWindows && index === 0 && typeof part === 'string') {
                if (!part.startsWith('/') && !part.startsWith('~') && part !== '.') {
                    return `/${part}`;
                }
            }

            return part;
        });
    }

    // Updated createDirPath function with built-in normalization
    async function createDirPath(...args) {
        const pathParts = Array.isArray(args[0]) ? args[0] : [...args];
        const normalizedParts = normalizePathParts(pathParts);
        
        let dirPath = path.join(...normalizedParts).replace(/\\/gi, "/");

        if (!checkDirPathPermissions(dirPath, "write")) {
            getDeniedError();
            return;
        }

        if (!fs.existsSync(dirPath)) {
            await fs.promises.mkdir(dirPath, { recursive: true });
        }
        return dirPath;
    }

    /*******************************
    ********************************
    *
    * Search & glob (zero-dependency);
    *
    * Pattern subset (shared by findFilesByPattern and filePattern filters):
    *   *   matches any run of characters except "/"
    *   ?   matches a single character except "/"
    *   **  matches any characters INCLUDING "/" — prefix a pattern with
    *       star-star-slash to search every depth (it also matches the root).
    * Braces, character classes, and extended globs are NOT supported — every
    * other character is literal. The same hand-rolled matcher runs on every
    * Node version so results are deterministic everywhere (deliberately NOT
    * fs.globSync, whose feature set differs across Node versions).
    ********************************
    *******************************/

    const REGEX_SPECIALS = /[.+^${}()|[\]\\]/g;

    function globToRegExp(pattern) {
        let out = "^";
        for (let i = 0; i < pattern.length; i += 1) {
            const ch = pattern[i];
            if (ch === "*") {
                if (pattern[i + 1] === "*") {
                    if (pattern[i + 2] === "/") {
                        out += "(?:.*/)?"; // "**/" spans zero or more directories
                        i += 2;
                    } else {
                        out += ".*";
                        i += 1;
                    }
                } else {
                    out += "[^/]*";
                }
            } else if (ch === "?") {
                out += "[^/]";
            } else {
                out += ch.replace(REGEX_SPECIALS, "\\$&");
            }
        }
        // Windows paths are case-insensitive; match there without case folding.
        return new RegExp(`${out}$`, process.platform === "win32" ? "i" : "");
    }

    /**
     * Optional progress callback (mission #6b). Wrap once so a faulty consumer
     * callback can never break the underlying operation. Contract: invoked once
     * per processed unit — { unit: "file"|"dir", phase: "scan"|"check"|"delete",
     * path } — MAY fire many times; the consumer throttles; return value ignored.
     */
    const progressReporter = (onProgress) =>
        typeof onProgress === "function"
            ? (info) => { try { onProgress(info); } catch { /* progress is best-effort */ } }
            : () => {};

    // Opaque continuation cursors (mission #6d): base64url JSON, validated on
    // decode — never trusted. `null` signals "invalid cursor" (fail-closed).
    function encodeResultCursor(state) {
        return Buffer.from(JSON.stringify(state), "utf8").toString("base64url");
    }

    function decodeResultCursor(cursor) {
        try {
            const parsed = JSON.parse(Buffer.from(String(cursor), "base64url").toString("utf8"));
            if (
                parsed && typeof parsed === "object" && !Array.isArray(parsed) &&
                Number.isSafeInteger(parsed.skip) && parsed.skip >= 0
            ) {
                return parsed;
            }
            return null;
        } catch {
            return null;
        }
    }

    // Depth-first walk collecting FILE paths (forward-slash strings) under root.
    async function walkFiles(rootPath, excludedDirs, onFile) {
        const entries = await fs.promises.readdir(rootPath, { withFileTypes: true });
        for (const entry of entries) {
            const entryPath = `${rootPath}/${entry.name}`.replace(/\/{2,}/g, "/");
            if (entry.isDirectory()) {
                if (!excludedDirs.includes(entry.name)) {
                    const stop = await walkFiles(entryPath, excludedDirs, onFile);
                    if (stop) return true; // propagate the abort up the tree
                }
            } else if (entry.isFile()) {
                const stop = await onFile(entryPath);
                if (stop) return true; // signal to abort the whole walk
            }
        }
        return false;
    }

    const DEFAULT_MAX_SEARCH_FILE_BYTES = 2_000_000;

    /**
     * Regex search over a permission-gated tree ("r" permission on `path`).
     * `file` results are relative to the searched root, forward-slash separated.
     * Binary files (containing a NUL byte) and files larger than
     * `maxFileSizeBytes` are skipped; caps are fail-safe (truncated flag).
     */
    async function searchInFiles({
        path: rootPath,
        pattern,
        filePattern = null,
        caseSensitive = false,
        contextLines = 0,
        maxMatches = 200,
        maxPerFile = 50,
        excludedDirs = [],
        maxFileSizeBytes = DEFAULT_MAX_SEARCH_FILE_BYTES,
        cursor = null,
        onProgress = null,
    } = {}) {

        if (!checkDirPathPermissions(rootPath, "read")) {
            getDeniedError();
        }

        let regex;
        try {
            regex = new RegExp(pattern, caseSensitive ? "" : "i");
        } catch (err) {
            return { matches: [], truncated: false, filesScanned: 0, error: `Invalid regular expression: ${err.message}` };
        }

        // Continuation cursor (mission #6d, opt-in): "start" for the first page
        // or the nextCursor from a previous page. Omitted => legacy behavior
        // bit-for-bit (walk-order matches, legacy truncated semantics, no
        // nextCursor field). When paginating, ONE probe match is collected past
        // the page so truncated/nextCursor report only MORE ACTUALLY REMAINING.
        const paginating = cursor !== null && cursor !== undefined;
        let skip = 0;
        if (paginating) {
            if (cursor === "start") {
                skip = 0;
            } else {
                const decoded = decodeResultCursor(cursor);
                if (!decoded) {
                    return { matches: [], truncated: false, filesScanned: 0, error: "Invalid cursor" };
                }
                skip = decoded.skip;
            }
        }
        const collectLimit = paginating ? skip + maxMatches + 1 : maxMatches;

        const matches = [];
        const fileRegex = filePattern ? globToRegExp(filePattern) : null;
        const report = progressReporter(onProgress);
        let filesScanned = 0;
        let perFileTruncated = false;
        let stoppedEarly = false; // the global collect cap cut the walk
        let walkError = null;

        try {
            await walkFiles(path.resolve(rootPath).replace(/\\/g, "/"), excludedDirs, async (filePath) => {
                if (fileRegex && !fileRegex.test(path.basename(filePath))) {
                    return false;
                }
                let content;
                try {
                    const stats = await fs.promises.stat(filePath);
                    if (stats.size > maxFileSizeBytes) return false;
                    content = await fs.promises.readFile(filePath, "utf8");
                } catch {
                    return false; // unreadable mid-flight: skip rather than fail the search
                }
                filesScanned += 1;
                report({ unit: "file", phase: "scan", path: filePath });
                if (content.includes("\u0000")) return false; // binary

                const lines = content.split(/\r?\n/);
                let perFile = 0;
                for (let i = 0; i < lines.length; i += 1) {
                    if (!regex.test(lines[i])) continue;
                    if (perFile >= maxPerFile) {
                        perFileTruncated = true;
                        break; // this file's cap; keep scanning other files
                    }
                    perFile += 1;
                    const match = {
                        file: path.relative(path.resolve(rootPath), filePath).replace(/\\/g, "/"),
                        line: i + 1,
                        text: lines[i],
                    };
                    if (contextLines > 0) {
                        match.context = lines.slice(Math.max(0, i - contextLines), i + 1 + contextLines);
                    }
                    matches.push(match);
                    if (matches.length >= collectLimit) {
                        stoppedEarly = true;
                        return true; // stop the whole walk
                    }
                }
                return false;
            });
        } catch (err) {
            walkError = err.message;
        }

        const moreRemaining = matches.length > skip + maxMatches;
        const page = matches.slice(skip, skip + maxMatches);
        const truncated = paginating ? perFileTruncated || moreRemaining : stoppedEarly || perFileTruncated;
        const result = { matches: page, truncated, filesScanned };
        if (paginating && moreRemaining) {
            result.nextCursor = encodeResultCursor({ skip: skip + page.length });
        }
        if (walkError) result.error = walkError;
        return result;
    }

    /**
     * Glob discovery ("r" permission on `root`): returns matching file paths
     * RELATIVE to root, forward-slash separated, sorted for determinism.
     * `cursor` (opt-in, mission #6d): "start" or a nextCursor — pages come back
     * in WALK order (not sorted; a partial page cannot be globally sorted
     * without the full result set) and carry `nextCursor` when more remain.
     * Without a cursor the behavior is bit-for-bit the legacy contract.
     */
    async function findFilesByPattern({ root, pattern, excludedDirs = [], maxResults = 1000, cursor = null } = {}) {

        if (!checkDirPathPermissions(root, "read")) {
            getDeniedError();
        }

        let regex;
        try {
            // A pattern with no "/" matches on the base name at any depth;
            // a pattern WITH "/" (e.g. "src/**/*.js") matches the relative path.
            regex = globToRegExp(pattern.includes("/") ? pattern : `**/${pattern}`);
        } catch (err) {
            return { matches: [], truncated: false, error: `Invalid glob pattern: ${err.message}` };
        }

        const paginating = cursor !== null && cursor !== undefined;
        let skip = 0;
        if (paginating) {
            if (cursor === "start") {
                skip = 0;
            } else {
                const decoded = decodeResultCursor(cursor);
                if (!decoded) {
                    return { matches: [], truncated: false, error: "Invalid cursor" };
                }
                skip = decoded.skip;
            }
        }
        const collectLimit = paginating ? skip + maxResults + 1 : maxResults;

        const resolvedRoot = path.resolve(root).replace(/\\/g, "/");
        const matches = [];
        let stoppedEarly = false;
        let walkError = null;

        try {
            await walkFiles(resolvedRoot, excludedDirs, async (filePath) => {
                const relative = path.relative(resolvedRoot, filePath).replace(/\\/g, "/");
                if (regex.test(relative)) {
                    matches.push(relative);
                    if (matches.length >= collectLimit) {
                        stoppedEarly = true;
                        return true;
                    }
                }
                return false;
            });
        } catch (err) {
            walkError = err.message;
        }

        const moreRemaining = matches.length > skip + maxResults;
        if (!paginating) {
            matches.sort(); // legacy: sorted page (default output unchanged)
        }
        const page = matches.slice(skip, skip + maxResults);
        const result = { matches: page, truncated: paginating ? moreRemaining : stoppedEarly };
        if (paginating && moreRemaining) {
            result.nextCursor = encodeResultCursor({ skip: skip + page.length });
        }
        if (walkError) result.error = walkError;
        return result;
    }

    /**
     * Permission-gated directory tree ("r" on `root`), nested, for a cheap
     * structural overview before targeted reads. Entries are sorted
     * directories-first then name (case-insensitive, Windows-friendly), with
     * `path` RELATIVE to root using forward slashes (same convention as
     * findFilesByPattern). Symlinks/junctions match neither isDirectory() nor
     * isFile() and are skipped — no link-escape, same semantics as walkFiles.
     * `depth` limits recursion (dirs at the cap carry `truncated:true`);
     * `maxEntries` caps total entries (walk aborts, `truncated:true`);
     * `includeSizes` adds byte sizes to file entries.
     */
    async function tree({ root, depth = Infinity, includeFiles = true, includeSizes = false, excludedDirs = [], maxEntries = 1000 } = {}) {

        if (!checkDirPathPermissions(root, "read")) {
            getDeniedError();
        }

        const resolvedRoot = path.resolve(root).replace(/\\/g, "/");
        let entryCount = 0;
        let truncated = false;
        let walkError = null;

        const walk = async (dirAbs, dirDepth) => {
            let dirEntries;
            try {
                dirEntries = await fs.promises.readdir(dirAbs, { withFileTypes: true });
            } catch (err) {
                walkError = err.message; // unreadable dir mid-flight: stop descending, keep what we have
                return [];
            }
            const visible = dirEntries.filter((e) => (e.isDirectory() && !excludedDirs.includes(e.name)) || (e.isFile() && includeFiles));
            visible.sort((a, b) => {
                if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
                return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
            });
            const children = [];
            for (const entry of visible) {
                if (truncated) break;
                entryCount += 1;
                if (entryCount > maxEntries) {
                    truncated = true;
                    entryCount -= 1;
                    break;
                }
                const relPath = path.relative(resolvedRoot, `${dirAbs}/${entry.name}`).replace(/\\/g, "/");
                const node = { name: entry.name, path: relPath };
                if (entry.isDirectory()) {
                    node.type = "dir";
                    if (dirDepth + 1 >= depth) {
                        node.truncated = true;
                    } else {
                        node.children = await walk(`${dirAbs}/${entry.name}`, dirDepth + 1);
                    }
                } else {
                    node.type = "file";
                    if (includeSizes) {
                        try {
                            node.size = (await fs.promises.stat(`${dirAbs}/${entry.name}`)).size;
                        } catch {
                            node.size = null; // vanished mid-walk
                        }
                    }
                }
                children.push(node);
            }
            return children;
        };

        const entries = await walk(resolvedRoot, 0);
        const result = { root: resolvedRoot, entries, entryCount, truncated };
        if (walkError) result.error = walkError;
        return result;
    }

    return {
        getUserAllowedPathsByPermissionType,
        getUserAllowedPaths,
        getUserFsPermission,
        checkDirPathPermissions,
        getFileObject,
        mimeTypes,
        baseName,
        fileExists,
        isFile,
        isDirectory,
        getFileExt,
        getParentDir,
        readdir,
        readdirSync,
        mkdir,
        mkdirSync,
        deleteDir,
        deleteDirSync,
        readFile,
        readFileSync,
        appendFile,
        appendFileSync,
        writeFile,
        writeFileSync,
        searchInFiles,
        findFilesByPattern,
        deleteFile,
        deleteFileSync,
        getFileSize,
        isFileEmpty,
        isFileEmptySync,
        isDirectoryEmpty,
        isDirectoryEmptySync,
        getAllFilesFromDirectory,
        getAllFilesFromDirectorySync,
        getAllDirsFromDirectory,
        getAllDirsFromDirectorySync,
        getAllFilesRecursively,
        getAllFilesRecursivelySync,
        deleteAllFilesInDirPath,
        deleteAllDirsInDirPath,
        deleteAllInDirPath,
        deleteAllEmptyFilesInDirectory,
        deleteAllEmptyDirsInDirectory,
        getMimeType,
        getFileExtensionsByMimeType,
        getSpecifiedExt,
        createDirPath,
        tree,
    }

}
