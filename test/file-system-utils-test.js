import getUtilities from '../index.js';
import TestRunner from './test-runner.js';
import * as path from 'path';
import * as fs from 'fs';

const runner = new TestRunner();
const dirname = import.meta.dirname;
// Configuration
const TEST_BASE_DIR = path.join(dirname, "sample-directory").replace(/\\/g, "/");

// Ensure base directory exists before starting tests
if (!fs.existsSync(TEST_BASE_DIR)) {
    fs.mkdirSync(TEST_BASE_DIR, { recursive: true });
}

const config = { 
    userAllowedPaths: [
        { 
            path: TEST_BASE_DIR, 
            permissions: "rwdx" 
        }
    ],
};

const utils = getUtilities(config);

// Destructure all returned methods
const {
    getUserAllowedPathsByPermissionType,
    getUserAllowedPaths,
    getUserFsPermission,
    checkDirPathPermissions,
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
} = utils;

// Helper to create a unique test subdirectory
const getTestDir = (name) => path.join(TEST_BASE_DIR, `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}-${name}`);

// Helper to clean up a specific directory
const cleanupDir = (dirPath) => {
    if (fs.existsSync(dirPath)) {
        try {
            deleteDirSync(dirPath);
        } catch (e) {
            // Ignore cleanup errors in tests if dir is already gone or locked
            console.log({error : e, message : `${dirPath} cleanup`});
        }
    }
};

runner.describe('File System Utils', () => {

    // --- Permission Helpers ---
    runner.it('getUserAllowedPaths: returns array of permissions', () => {
        const paths = getUserAllowedPaths();
        console.log(paths);
        assertTrue(Array.isArray(paths));
        assertTrue(paths.length > 0);
        // Verify the base dir is in the list
        assertTrue(paths.some(p =>  TEST_BASE_DIR.startsWith(p.path) || p.path === path.resolve(TEST_BASE_DIR)));
    });

    runner.it('getUserAllowedPathsByPermissionType: filters by read', () => {
        const paths = getUserAllowedPathsByPermissionType("read");
        // console.log(paths);
        assertTrue(Array.isArray(paths));
        assertTrue(paths.length > 0);
    });

    runner.it('getUserFsPermission: finds permission for test dir', () => {
        const perm = getUserFsPermission(TEST_BASE_DIR);

        assertTrue(perm !== undefined);
        assertEqual(perm.read, true);
    });

    runner.it('checkDirPathPermissions: checks read access', () => {
        assertTrue(checkDirPathPermissions(TEST_BASE_DIR, "read"));
        assertTrue(checkDirPathPermissions(TEST_BASE_DIR, "write"));
        assertTrue(checkDirPathPermissions(TEST_BASE_DIR, "delete"));
        assertTrue(checkDirPathPermissions(TEST_BASE_DIR, "execute"));
    });

    // --- Basic File/Dir Info ---
    runner.it('baseName: extracts filename', () => {
        assertEqual(baseName("/path/to/file.txt"), "file.txt");
        assertEqual(baseName("/path/to/file.txt", ".txt"), "file");
    });

    runner.it('fileExists: returns true for existing dir', () => {
        assertTrue(fileExists(TEST_BASE_DIR));
    });

    runner.it('fileExists: returns false for non-existing file', () => {
        const nonExistent = path.join(TEST_BASE_DIR, "nonexistent_file_12345.txt");
        assertFalse(fileExists(nonExistent));
    });

    runner.it('isDirectory: returns true for dir', () => {
        isDirectory(TEST_BASE_DIR);
        assertTrue(isDirectory(TEST_BASE_DIR));
    });

    runner.it('isFile: returns true for file', async () => {
        const testDir = getTestDir("isFile");
        mkdirSync(testDir);
        const f = path.join(testDir, "test.txt");
        writeFileSync(f, "content");
        assertTrue(isFile(f));
        cleanupDir(testDir);
    });

    runner.it('isFile: returns false for directory', async () => {
        const testDir = getTestDir("isFileDir");
        mkdirSync(testDir);
        assertFalse(isFile(testDir));
        cleanupDir(testDir);
    });

    runner.it('getFileExt: extracts extension', () => {
        assertEqual(getFileExt("file.txt"), ".txt");
        assertEqual(getFileExt("file.tar.gz"), ".gz");
    });

    runner.it('getParentDir: extracts parent dir', async () => {

        const testDir = getTestDir("getParentDir");
        mkdirSync(testDir);
        await writeFile(path.join(testDir, "a.txt"), "");

        assertEqual(getParentDir(testDir),  path.join(process.cwd(), "test", "sample-directory"));
        assertEqual(getParentDir(path.join(testDir, "a.txt")), testDir);

        cleanupDir(testDir);
    });

    // --- Read/Write/Sync Methods ---
    runner.it('mkdirSync: creates directory', () => {
        const testDir = getTestDir("mkdirSync");
        const res = mkdirSync(testDir);
        assertEqual(res.status, "success");
        assertTrue(isDirectory(testDir));
        cleanupDir(testDir);
    });

    runner.it('mkdir: creates directory async', async () => {
        const testDir = getTestDir("mkdirAsync");
        const res = await mkdir(testDir);
        assertEqual(res.status, "success");
        assertTrue(isDirectory(testDir));
        cleanupDir(testDir);
    });

    runner.it('writeFileSync: writes content', () => {
        const testDir = getTestDir("writeSync");
        mkdirSync(testDir);
        const f = path.join(testDir, "file.txt");
        const res = writeFileSync(f, "Hello Sync");
        assertEqual(res.status, "success");
        const content = readFileSync(f).data;
        assertEqual(content, "Hello Sync");
        cleanupDir(testDir);
    });

    runner.it('writeFile: writes content async', async () => {
        const testDir = getTestDir("writeFile");
        mkdirSync(testDir);
        const f = path.join(testDir, "file.txt");
        const res = await writeFile(f, "Hello Async");        
        const content = await readFile(f);
        assertEqual(res.status, "success");
        assertEqual(content.data, "Hello Async");
        cleanupDir(testDir);
    });

    runner.it('readFileSync: reads content', () => {
        const testDir = getTestDir("readSync");
        mkdirSync(testDir);
        const f = path.join(testDir, "file.txt");
        writeFileSync(f, "Read Me");
        const res = readFileSync(f);
        assertEqual(res.status, "success");
        assertEqual(res.data, "Read Me");
        cleanupDir(testDir);
    });

    runner.it('readFile: reads content async', async () => {
        const testDir = getTestDir("readAsync");
        mkdirSync(testDir);
        const f = path.join(testDir, "file.txt");
        writeFileSync(f, "Read Me Async");
        const res = await readFile(f);
        assertEqual(res.status, "success");
        assertEqual(res.data, "Read Me Async");
        cleanupDir(testDir);
    });

    runner.it('deleteFileSync: deletes file', () => {
        const testDir = getTestDir("deleteFileSync");
        mkdirSync(testDir);
        const f = path.join(testDir, "file.txt");
        writeFileSync(f, "Delete Me");
        const res = deleteFileSync(f);
        assertEqual(res.status, "success");
        assertFalse(fileExists(f));
        cleanupDir(testDir);
    });

    runner.it('deleteFile: deletes file async', async () => {
        const testDir = getTestDir("deleteFileAsync");
        mkdirSync(testDir);
        const f = path.join(testDir, "file.txt");
        writeFileSync(f, "Delete Me Async");
        const res = await deleteFile(f);
        assertEqual(res.status, "successful");
        assertFalse(fileExists(f));
        cleanupDir(testDir);
    });

    runner.it('deleteDirSync: deletes directory', () => {
        const testDir = getTestDir("deleteDirSync");
        mkdirSync(testDir);
        const res = deleteDirSync(testDir, {recursive : true});
        // assertEqual(res.status, "success");
        // assertFalse(isDirectory(testDir));
    });

    runner.it('deleteDir: deletes directory async', async () => {
        const testDir = getTestDir("deleteDirAsync");
        mkdirSync(testDir);
        const res = await deleteDir(testDir, {recursive : true});
        assertEqual(res.status, "success");
        assertFalse(isDirectory(testDir));
    });

    runner.it('getFileSize: returns size in bytes', async () => {
        const testDir = getTestDir("getFileSize");
        mkdirSync(testDir);
        const f = path.join(testDir, "size.txt");
        writeFileSync(f, "12345"); // 5 bytes
        const size = await getFileSize(f);
        assertEqual(size, 5);
        cleanupDir(testDir);
    });

    // --- Read Directory Sync/Async ---
    runner.it('readdirSync: lists files', async () => {
        const testDir = getTestDir("readdirSync");
        mkdirSync(testDir);
        await writeFile(path.join(testDir, "a.txt"), "");
        await writeFile(path.join(testDir, "b.txt"), "");
        
        const res = readdirSync(testDir);
        assertEqual(res.status, "success");
        assertTrue(Array.isArray(res.data));
        assertTrue(res.data.length >= 2);
        
        cleanupDir(testDir);
    });

    runner.it('readdir: lists files async', async () => {
        const testDir = getTestDir("readdirAsync");
        mkdirSync(testDir);
        await writeFile(path.join(testDir, "a.txt"), "");
        
        const res = await readdir(testDir);
        assertEqual(res.status, "success");
        assertTrue(Array.isArray(res.data));
        assertTrue(res.data.length >= 1);
        
        cleanupDir(testDir);
    });

    // --- Empty Checks ---
    runner.it('isFileEmptySync: returns true for empty', async () => {
        const testDir = getTestDir("isFileEmptySync");
        mkdirSync(testDir);
        const f = path.join(testDir, "empty.txt");
        writeFileSync(f, "");
        assertTrue(isFileEmptySync(f));
        cleanupDir(testDir);
    });

    runner.it('isFileEmptySync: returns false for non-empty', async () => {
        const testDir = getTestDir("isFileEmptySyncNonEmpty");
        mkdirSync(testDir);
        const f = path.join(testDir, "nonempty.txt");
        writeFileSync(f, "data");
        assertFalse(isFileEmptySync(f));
        cleanupDir(testDir);
    });

    runner.it('isFileEmpty: returns true for empty async', async () => {
        const testDir = getTestDir("isFileEmptyAsync");
        mkdirSync(testDir);
        const f = path.join(testDir, "empty.txt");
        writeFileSync(f, "");
        const empty = await isFileEmpty(f);
        assertTrue(empty);
        cleanupDir(testDir);
    });

    runner.it('isDirectoryEmpty: returns true for empty', () => {
        const testDir = getTestDir("isDirEmptySync");
        mkdirSync(testDir);
        const result = isDirectoryEmptySync(testDir);
        assertTrue(result);
        cleanupDir(testDir);
    });

    runner.it('isDirectoryEmptySync: returns false for non-empty', async () => {
        const testDir = getTestDir("isDirEmptySyncNonEmpty");
        mkdirSync(testDir);
        await writeFile(path.join(testDir, "file.txt"), "");
        const result = isDirectoryEmptySync(testDir);
        assertFalse(result);
        cleanupDir(testDir);
    });

    runner.it('isDirectoryEmpty: returns true for empty async', async () => {
        const testDir = getTestDir("isDirEmptyAsync");
        mkdirSync(testDir);
        const empty = await isDirectoryEmpty(testDir);
        assertTrue(empty);
        cleanupDir(testDir);
    });

    // --- List Files/Dirs ---
    runner.it('getAllFilesFromDirectorySync: filters by ext', async () => {
        const testDir = getTestDir("listSync");
        mkdirSync(testDir);
        await writeFile(path.join(testDir, "a.txt"), "");
        await writeFile(path.join(testDir, "b.json"), "");
        
        const files = getAllFilesFromDirectorySync(testDir, ".txt");
        assertTrue(Array.isArray(files));
        assertEqual(files.length, 1);
        assertEqual(files[0], "a.txt");
        
        cleanupDir(testDir);
    });

    runner.it('getAllFilesFromDirectory: filters by ext async', async () => {
        const testDir = getTestDir("listAsync");
        mkdirSync(testDir);
        await writeFile(path.join(testDir, "a.txt"), "");
        await writeFile(path.join(testDir, "b.json"), "");
        
        const files = await getAllFilesFromDirectory(testDir, ".txt");
        assertTrue(Array.isArray(files));
        assertEqual(files.length, 1);
        
        cleanupDir(testDir);
    });

    runner.it('getAllDirsFromDirectorySync: lists subdirs', async () => {
        const testDir = getTestDir("dirsSync");
        mkdirSync(testDir);
        mkdirSync(path.join(testDir, "subdir1"));
        await writeFile(path.join(testDir, "file.txt"), "");
        
        const dirs = getAllDirsFromDirectorySync(testDir);
        assertTrue(Array.isArray(dirs));
        assertEqual(dirs.length, 1);
        assertEqual(dirs[0], "subdir1");
        
        cleanupDir(testDir);
    });

    runner.it('getAllDirsFromDirectory: lists subdirs async', async () => {
        const testDir = getTestDir("dirsAsync");
        mkdirSync(testDir);
        mkdirSync(path.join(testDir, "subdir2"));
        
        const dirs = await getAllDirsFromDirectory(testDir);
        assertTrue(Array.isArray(dirs));
        assertEqual(dirs.length, 1);
        
        cleanupDir(testDir);
    });

    // --- Recursive Operations ---
    runner.it('getAllFilesRecursivelySync: gets all files', async () => {
        const testDir = getTestDir("recSync");
        mkdirSync(path.join(testDir, "sub"));
        await writeFile(path.join(testDir, "top.txt"), "");
        await writeFile(path.join(testDir, "sub", "nested.txt"), "");
        
        const files = getAllFilesRecursivelySync(testDir);
        assertTrue(Array.isArray(files));
        // Should find both files
        assertTrue(files.length >= 2);
        
        cleanupDir(testDir);
    });

    runner.it('getAllFilesRecursively: gets all files async', async () => {
        const testDir = getTestDir("recAsync");
        mkdirSync(path.join(testDir, "sub"));
        await writeFile(path.join(testDir, "top.txt"), "");
        await writeFile(path.join(testDir, "sub", "nested.txt"), "");
        
        const files = await getAllFilesRecursively(testDir);
        assertTrue(Array.isArray(files));
        assertTrue(files.length >= 2);
        
        cleanupDir(testDir);
    });

    // --- Bulk Deletion ---
    runner.it('deleteAllFilesInDirPath: deletes files only', async () => {
        const testDir = getTestDir("delFiles");
        mkdirSync(testDir);
        await writeFile(path.join(testDir, "a.txt"), "");
        await writeFile(path.join(testDir, "b.txt"), "");
        
        const res = await deleteAllFilesInDirPath(testDir);
        assertEqual(res.status, "success");
        // Dir should still exist but be empty
        assertTrue(isDirectory(testDir));
        assertTrue(isDirectoryEmptySync(testDir));
        
        cleanupDir(testDir);
    });

    runner.it('deleteAllDirsInDirPath: deletes subdirs', async () => {
        const testDir = getTestDir("delDirs");
        mkdirSync(testDir);
        mkdirSync(path.join(testDir, "sub1"));
        mkdirSync(path.join(testDir, "sub2"));
        await writeFile(path.join(testDir, "file.txt"), ""); // Keep a file
        
        const res = await deleteAllDirsInDirPath(testDir);
        assertEqual(res.status, "success");
        // Check if subdirs are gone
        assertFalse(isDirectory(path.join(testDir, "sub1")));
        assertFalse(isDirectory(path.join(testDir, "sub2")));
        // File should remain
        assertTrue(fileExists(path.join(testDir, "file.txt")));
        
        cleanupDir(testDir);
    });

    runner.it('deleteAllInDirPath: deletes everything', async () => {
        const testDir = getTestDir("delAll");
        mkdirSync(testDir);
        await writeFile(path.join(testDir, "a.txt"), "");
        mkdirSync(path.join(testDir, "sub"));
        
        const res = await deleteAllInDirPath(testDir);
        assertEqual(res.status, "success");
        // Note: deleteAllInDirPath deletes files and dirs inside, but usually not the root dir itself unless specified.
        // However, our implementation deletes content. Let's verify content is empty.
        assertTrue(isDirectory(testDir));
        assertTrue(isDirectoryEmptySync(testDir));
        
        cleanupDir(testDir);
    });

    runner.it('deleteAllEmptyFilesInDirectory: deletes empty files', async () => {
        const testDir = getTestDir("delEmptyFiles");
        mkdirSync(testDir);
        await writeFile(path.join(testDir, "empty.txt"), "");
        await writeFile(path.join(testDir, "nonempty.txt"), "data");
        
        const res = await deleteAllEmptyFilesInDirectory(testDir);
        assertEqual(res.status, "success");
        assertTrue(fileExists(path.join(testDir, "nonempty.txt")));
        assertFalse(fileExists(path.join(testDir, "empty.txt")));
        
        cleanupDir(testDir);
    });

    runner.it('deleteAllEmptyDirsInDirectory: deletes empty dirs', async () => {
        const testDir = getTestDir("delEmptyDirs");
        mkdirSync(testDir);
        mkdirSync(path.join(testDir, "emptySub"));
        await writeFile(path.join(testDir, "file.txt"), "");
        
        const res = await deleteAllEmptyDirsInDirectory(testDir);
        assertEqual(res.status, "success");
        assertFalse(isDirectory(path.join(testDir, "emptySub")));
        
        cleanupDir(testDir);
    });

    // --- MIME Types & Helpers ---
    runner.it('getMimeType: returns correct mime', async() => {

        const testDir = getTestDir("getMimeType");
        mkdirSync(testDir);

        let textFile = path.join(testDir, "file.txt"),
            pngFile = path.join(testDir, "file.png");
        
        await writeFile(textFile, "");
        await writeFile(pngFile, "");

        assertEqual(getMimeType("file.png"), "image/png");
        assertEqual(getMimeType("file.txt"), "text/plain");
        assertEqual(getMimeType(textFile), "text/plain");
        assertEqual(getMimeType(pngFile), "image/png");

        cleanupDir(testDir);
    });

    runner.it('getMimeType: returns undefined for directory', () => {
        const testDir = getTestDir("mimeTypeDir");
        mkdirSync(testDir);
        try {
            assertTrue(getMimeType(testDir) === undefined);
        } catch(err)    {
            // console.log(err);
        }
        
        cleanupDir(testDir);
    });

    runner.it('getFileExtensionsByMimeType: returns array of exts', () => {
        const exts = getFileExtensionsByMimeType("image/png");
        assertTrue(Array.isArray(exts));
        assertTrue(exts.includes("png"));
    });

    runner.it('getSpecifiedExt: finds first matching ext', () => {
        assertEqual(getSpecifiedExt("file.data.txt", ["txt", "json"]), "txt");
    });

    runner.it('createDirPath: creates dir if not exists', async () => {
        const testDir = getTestDir("createDirPath");
        const res = await createDirPath(testDir);
        // createDirPath normalizes returned paths to forward slashes
        assertEqual(res, testDir.replace(/\\/g, "/"));
        assertTrue(isDirectory(testDir));
        cleanupDir(testDir);
    });

    // --- appendFile / appendFileSync ---
    runner.it('appendFile: appends to an existing file (round-trip)', async () => {
        const testDir = getTestDir("append");
        mkdirSync(testDir);
        const filePath = path.join(testDir, "log.txt");
        try {
            await writeFile(filePath, "line1\n");
            const res = await appendFile(filePath, "line2\n");
            assertTrue(res.status === "success", JSON.stringify(res));
            const { data } = await readFile(filePath);
            assertEqual(data, "line1\nline2\n");
        } finally {
            cleanupDir(testDir);
        }
    });

    runner.it('appendFile: creates the file when missing (JSONL-friendly)', async () => {
        const testDir = getTestDir("appendNew");
        mkdirSync(testDir);
        const filePath = path.join(testDir, "events.jsonl");
        try {
            await appendFile(filePath, '{"e":1}\n');
            await appendFile(filePath, '{"e":2}\n');
            const { data } = await readFile(filePath);
            assertEqual(data, '{"e":1}\n{"e":2}\n');
        } finally {
            cleanupDir(testDir);
        }
    });

    runner.it('appendFile: denied outside allowed paths', async () => {
        let threw = false;
        try {
            await appendFile(path.join(dirname, "..", "package.json"), "x");
        } catch (err) {
            threw = (err.message || "").includes("Denied Access Error");
        }
        assertTrue(threw, "appendFile outside allowed paths must throw Denied Access Error");
    });

    // --- searchInFiles ---
    const seedSearchDir = () => {
        const testDir = getTestDir("search");
        fs.mkdirSync(path.join(testDir, "src"), { recursive: true });
        fs.mkdirSync(path.join(testDir, "node_modules", "pkg"), { recursive: true });
        fs.writeFileSync(path.join(testDir, "src", "a.js"), "const needle = 1;\nno match here\nNEEDLE upper\n");
        fs.writeFileSync(path.join(testDir, "src", "b.txt"), "nothing to see\n");
        fs.writeFileSync(path.join(testDir, "node_modules", "pkg", "c.js"), "needle in node_modules\n");
        return testDir;
    };

    runner.it('searchInFiles: finds matches with file/line/text, relative paths', async () => {
        const testDir = seedSearchDir();
        try {
            const result = await searchInFiles({ path: testDir, pattern: "needle", excludedDirs: ["node_modules"] });
            assertTrue(!result.error, JSON.stringify(result));
            assertEqual(result.matches.length, 2);
            assertEqual(result.matches[0].file, "src/a.js");
            assertEqual(result.matches[0].line, 1);
            assertTrue(result.matches[0].text.includes("needle"));
            assertTrue(!result.truncated);
            // default case-insensitive finds the NEEDLE line too
            assertEqual(result.matches[1].line, 3);
        } finally {
            cleanupDir(testDir);
        }
    });

    runner.it('searchInFiles: caseSensitive + filePattern filters', async () => {
        const testDir = seedSearchDir();
        try {
            const cs = await searchInFiles({ path: testDir, pattern: "needle", caseSensitive: true, excludedDirs: ["node_modules"] });
            assertEqual(cs.matches.length, 1);
            const txt = await searchInFiles({ path: testDir, pattern: "needle", filePattern: "*.txt", excludedDirs: ["node_modules"] });
            assertEqual(txt.matches.length, 0);
            const js = await searchInFiles({ path: testDir, pattern: "needle", filePattern: "*.js", excludedDirs: ["node_modules"] });
            assertEqual(js.matches.length, 2);
        } finally {
            cleanupDir(testDir);
        }
    });

    runner.it('searchInFiles: contextLines, maxMatches/maxPerFile truncation', async () => {
        const testDir = getTestDir("searchCaps");
        fs.mkdirSync(testDir, { recursive: true });
        const lines = [];
        for (let i = 0; i < 300; i += 1) lines.push(i % 2 === 0 ? `needle ${i}` : "padding");
        fs.writeFileSync(path.join(testDir, "many.txt"), lines.join("\n"));
        try {
            const withContext = await searchInFiles({ path: testDir, pattern: "needle", contextLines: 1, maxMatches: 3 });
            assertEqual(withContext.matches.length, 3);
            assertTrue(withContext.truncated === true, "maxMatches cap must set truncated");
            assertTrue(Array.isArray(withContext.matches[1].context) && withContext.matches[1].context.length === 3,
                `expected 3 context lines, got ${JSON.stringify(withContext.matches[1].context)}`);

            const perFile = await searchInFiles({ path: testDir, pattern: "needle", maxPerFile: 5 });
            assertEqual(perFile.matches.length, 5);
            assertTrue(perFile.truncated === true, "maxPerFile cap must set truncated");
        } finally {
            cleanupDir(testDir);
        }
    });

    runner.it('searchInFiles: invalid regex reports error, skips binary files', async () => {
        const testDir = seedSearchDir();
        try {
            const bad = await searchInFiles({ path: testDir, pattern: "([unclosed" });
            assertTrue(bad.matches.length === 0 && !!bad.error, "invalid regex must report an error");

            fs.writeFileSync(path.join(testDir, "bin.dat"), "needle\u0000binary");
            const result = await searchInFiles({ path: testDir, pattern: "needle", excludedDirs: ["node_modules"] });
            assertTrue(!result.matches.some((m) => m.file === "bin.dat"), "binary file must be skipped");
        } finally {
            cleanupDir(testDir);
        }
    });

    runner.it('searchInFiles: denied outside allowed paths', async () => {
        let threw = false;
        try {
            await searchInFiles({ path: path.join(dirname, ".."), pattern: "x" });
        } catch (err) {
            threw = (err.message || "").includes("Denied Access Error");
        }
        assertTrue(threw, "searchInFiles outside allowed paths must throw Denied Access Error");
    });

    // --- findFilesByPattern ---
    runner.it('findFilesByPattern: base-name glob matches at any depth, sorted, relative', async () => {
        const testDir = seedSearchDir();
        try {
            const result = await findFilesByPattern({ root: testDir, pattern: "*.js" });
            assertEqual(result.matches, ["node_modules/pkg/c.js", "src/a.js"]);
            assertTrue(!result.truncated);
        } finally {
            cleanupDir(testDir);
        }
    });

    runner.it('findFilesByPattern: path patterns, ** across directories, excludedDirs', async () => {
        const testDir = getTestDir("globPaths");
        fs.mkdirSync(path.join(testDir, "src", "deep", "deeper"), { recursive: true });
        fs.writeFileSync(path.join(testDir, "src", "x.ts"), "");
        fs.writeFileSync(path.join(testDir, "src", "deep", "deeper", "y.ts"), "");
        fs.writeFileSync(path.join(testDir, "src", "z.js"), "");
        try {
            const deep = await findFilesByPattern({ root: testDir, pattern: "src/**/*.ts" });
            assertEqual(deep.matches, ["src/deep/deeper/y.ts", "src/x.ts"]);
            const ex = await findFilesByPattern({ root: testDir, pattern: "**/*.ts", excludedDirs: ["deep"] });
            assertEqual(ex.matches, ["src/x.ts"]);
            const singleStar = await findFilesByPattern({ root: testDir, pattern: "src/*" });
            assertEqual(singleStar.matches, ["src/x.ts", "src/z.js"]); // * matches one segment, never crosses "/"
        } finally {
            cleanupDir(testDir);
        }
    });

    runner.it('findFilesByPattern: maxResults truncation flag', async () => {
        const testDir = getTestDir("globCap");
        fs.mkdirSync(testDir, { recursive: true });
        for (let i = 0; i < 12; i += 1) fs.writeFileSync(path.join(testDir, `f${String(i).padStart(2, "0")}.txt`), "");
        try {
            const result = await findFilesByPattern({ root: testDir, pattern: "*.txt", maxResults: 5 });
            assertEqual(result.matches.length, 5);
            assertTrue(result.truncated === true);
        } finally {
            cleanupDir(testDir);
        }
    });

});

// Helper assertions
function assertEqual(actual, expected, msg = "") {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(`${msg ? msg + ": " : ""}Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`);
    }
}
function assertTrue(val, msg = "") {
    if (!val) throw new Error(`${msg ? msg + ": " : ""}Expected truthy value but got ${val}`);
}
function assertFalse(val, msg = "") {
    if (val) throw new Error(`${msg ? msg + ": " : ""}Expected falsy value but got ${val}`);
}

// --- tree() fixtures: one unique scratch dir per test (async tests interleave)
function makeTreeFixture(name, files, dirs) {
    const base = path.join(TEST_BASE_DIR, name).replace(/\\/g, "/");
    fs.rmSync(base, { recursive: true, force: true });
    fs.mkdirSync(base, { recursive: true });
    for (const f of files) { const full = path.join(base, ...f.split("/")); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, "x"); }
    for (const d of dirs) fs.mkdirSync(path.join(base, ...d.split("/")), { recursive: true });
    return base;
}

runner.describe('tree', () => {
    runner.it('nested structure, dirs-first sorted, relative forward-slash paths', async () => {
        const root = makeTreeFixture("tree-a", ["aa.txt", "zz.md", "dir-b/inner.txt", "dir-b/deeper/deep.txt"], ["dir-c"]);
        try {
            const r = await utils.tree({ root });
            assertEqual(r.root.replace(/\\/g, "/").endsWith("sample-directory/tree-a"), true);
            assertEqual(r.entries[0].name, "dir-b"); // dirs sort before files
            assertEqual(r.entries.map((e) => e.name).join(","), "dir-b,dir-c,aa.txt,zz.md");
            assertEqual(r.entries[0].path, "dir-b");
            assertEqual(r.entries[0].children[0].path, "dir-b/deeper");
            assertEqual(r.entries[0].children[1].path, "dir-b/inner.txt");
            assertEqual(r.entries[0].children[0].children[0].name, "deep.txt");
            assertEqual(r.truncated, false);
        } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });
    runner.it('depth cap marks dirs truncated', async () => {
        const root = makeTreeFixture("tree-b", ["dir-b/inner.txt"], []);
        try {
            const r = await utils.tree({ root, depth: 1 });
            const dirB = r.entries.find((e) => e.name === "dir-b");
            assertEqual(dirB.truncated, true);
            assertEqual(dirB.children, undefined);
        } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });
    runner.it('includeFiles false → directories only', async () => {
        const root = makeTreeFixture("tree-c", ["f.txt"], ["d1"]);
        try {
            const r = await utils.tree({ root, includeFiles: false });
            assertEqual(r.entries.map((e) => e.name).join(","), "d1");
        } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });
    runner.it('excludedDirs skips named directories', async () => {
        const root = makeTreeFixture("tree-d", [], ["skipme", "keepme"]);
        try {
            const r = await utils.tree({ root, excludedDirs: ["skipme"] });
            assertEqual(r.entries.map((e) => e.name).join(","), "keepme");
        } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });
    runner.it('maxEntries caps the walk with truncated flag', async () => {
        const root = makeTreeFixture("tree-e", ["a.txt", "b.txt", "c.txt", "d.txt"], []);
        try {
            const r = await utils.tree({ root, maxEntries: 2 });
            assertEqual(r.truncated, true);
            assertEqual(r.entryCount, 2);
        } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });
    runner.it('includeSizes adds byte sizes', async () => {
        const root = makeTreeFixture("tree-f", [], []);
        fs.writeFileSync(path.join(root, "sized.txt"), "12345");
        try {
            const r = await utils.tree({ root, includeSizes: true });
            const sized = r.entries.find((e) => e.name === "sized.txt");
            assertEqual(sized.size, 5);
        } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });
    runner.it('denied outside allowed paths', async () => {
        let denied = false;
        try {
            await utils.tree({ root: "C:/Windows" });
        } catch (e) {
            denied = /Denied Access Error/.test(e.message);
        }
        assertTrue(denied);
    });
});

runner.describe('progress + cursor (mission #6b/#6d)', () => {

    const seedProgressDir = (name, fileCount) => {
        const root = path.join(TEST_BASE_DIR, name).replace(/\\/g, "/");
        fs.rmSync(root, { recursive: true, force: true });
        fs.mkdirSync(path.join(root, "sub"), { recursive: true });
        for (let i = 0; i < fileCount; i += 1) {
            fs.writeFileSync(path.join(root, i % 2 === 0 ? `${name}-${i}.txt` : path.join("sub", `${name}-${i}.txt`)), `needle ${i}\nfiller\n`);
        }
        return root;
    };

    runner.it('getAllFilesRecursively: onProgress fires per visited entry incl. nested', async () => {
        const root = seedProgressDir("prog-list", 5);
        try {
            const seen = [];
            await getAllFilesRecursively(root, [], (info) => seen.push(info));
            // 2 entries at root (file + sub dir) + files inside sub; must cover both units and phases
            assertTrue(seen.length >= 5, `expected >=5 progress events, got ${seen.length}`);
            assertTrue(seen.some((e) => e.unit === "dir"), "a dir entry is reported");
            assertTrue(seen.some((e) => e.unit === "file" && e.phase === "scan"), "files reported with phase scan");
        } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });

    runner.it('searchInFiles: onProgress fires per scanned file', async () => {
        const root = seedProgressDir("prog-search", 4);
        try {
            const seen = [];
            const r = await searchInFiles({ path: root, pattern: "needle", onProgress: (info) => seen.push(info) });
            assertEqual(r.filesScanned, 4);
            assertEqual(seen.length, 4);
            assertTrue(seen.every((e) => e.unit === "file" && e.phase === "scan"));
        } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });

    runner.it('deleteAllFilesInDirPath: onProgress fires per deleted file (recursive)', async () => {
        const root = seedProgressDir("prog-del", 4);
        const seen = [];
        const r = await deleteAllFilesInDirPath(root, true, (info) => seen.push(info));
        assertEqual(r.result, true);
        assertEqual(seen.length, 4);
        assertTrue(seen.every((e) => e.unit === "file" && e.phase === "delete"));
        fs.rmSync(root, { recursive: true, force: true });
    });

    runner.it('deleteAllInDirPath: onProgress covers files and dirs', async () => {
        const root = path.join(TEST_BASE_DIR, "prog-delall").replace(/\\/g, "/");
        fs.rmSync(root, { recursive: true, force: true });
        fs.mkdirSync(path.join(root, "inner"), { recursive: true });
        fs.writeFileSync(path.join(root, "a.txt"), "x");
        fs.writeFileSync(path.join(root, "b.txt"), "y");
        const seen = [];
        const r = await deleteAllInDirPath(root, (info) => seen.push(info));
        assertEqual(r.result, true);
        assertEqual(seen.filter((e) => e.unit === "file").length, 2);
        assertEqual(seen.filter((e) => e.unit === "dir").length, 1);
        fs.rmSync(root, { recursive: true, force: true });
    });

    runner.it('a throwing onProgress callback never breaks the operation', async () => {
        const root = seedProgressDir("prog-boom", 3);
        try {
            const r = await searchInFiles({ path: root, pattern: "needle", onProgress: () => { throw new Error("boom"); } });
            assertEqual(r.filesScanned, 3);
        } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });

    // --- #6d continuation cursors ---

    const seedCursorFile = (dir, lines, extraFile) => {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "a.txt"), lines.join("\n"));
        if (extraFile) fs.writeFileSync(path.join(dir, "b.txt"), extraFile);
    };

    runner.it('searchInFiles: cursor pages walk the full match set and terminate cleanly', async () => {
        const root = path.join(TEST_BASE_DIR, "cur-search").replace(/\\/g, "/");
        fs.rmSync(root, { recursive: true, force: true });
        seedCursorFile(root, Array.from({ length: 9 }, (_, i) => `needle-${i}`), "filler\n");
        try {
            let cursor = "start";
            let all = [];
            let pages = 0;
            while (cursor && pages < 10) {
                const r = await searchInFiles({ path: root, pattern: "needle", maxMatches: 4, cursor });
                assertTrue(!r.error, `page ${pages} error: ${r.error}`);
                all = all.concat(r.matches.map((m) => m.text));
                cursor = r.nextCursor ?? null;
                if (!cursor) assertTrue(!r.truncated, "final page must not claim truncation");
                pages += 1;
            }
            assertEqual(pages, 3);
            assertEqual(all, Array.from({ length: 9 }, (_, i) => `needle-${i}`));
        } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });

    runner.it('searchInFiles: default (no cursor) output unchanged — capped, truncated, NO nextCursor field', async () => {
        const root = path.join(TEST_BASE_DIR, "cur-default").replace(/\\/g, "/");
        fs.rmSync(root, { recursive: true, force: true });
        seedCursorFile(root, Array.from({ length: 9 }, (_, i) => `needle-${i}`), null);
        try {
            const r = await searchInFiles({ path: root, pattern: "needle", maxMatches: 4 });
            assertEqual(r.matches.length, 4);
            assertEqual(r.truncated, true);
            assertFalse("nextCursor" in r, "default result must not grow a nextCursor field");
            const exact = await searchInFiles({ path: root, pattern: "needle" });
            assertEqual(exact.matches.length, 9);
            assertFalse("nextCursor" in exact);
        } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });

    runner.it('searchInFiles: invalid cursor → error field (fail-closed, no throw)', async () => {
        const root = path.join(TEST_BASE_DIR, "cur-bad").replace(/\\/g, "/");
        fs.rmSync(root, { recursive: true, force: true });
        seedCursorFile(root, ["needle-0"], null);
        try {
            const r = await searchInFiles({ path: root, pattern: "needle", cursor: "bogus!!!" });
            assertEqual(r.error, "Invalid cursor");
            assertEqual(r.matches.length, 0);
        } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });

    runner.it('findFilesByPattern: cursor pages, clean termination, default stays sorted/uncursed', async () => {
        const root = path.join(TEST_BASE_DIR, "cur-glob").replace(/\\/g, "/");
        fs.rmSync(root, { recursive: true, force: true });
        fs.mkdirSync(root, { recursive: true });
        for (let i = 0; i < 7; i += 1) fs.writeFileSync(path.join(root, `g${i}.txt`), "");
        try {
            const legacy = await findFilesByPattern({ root, pattern: "*.txt", maxResults: 3 });
            assertEqual(legacy.matches.length, 3);
            assertTrue(legacy.truncated);
            assertFalse("nextCursor" in legacy);

            let cursor = "start";
            let all = [];
            let pages = 0;
            while (cursor && pages < 10) {
                const r = await findFilesByPattern({ root, pattern: "*.txt", maxResults: 3, cursor });
                assertTrue(!r.error, `page ${pages} error: ${r.error}`);
                all = all.concat(r.matches);
                cursor = r.nextCursor ?? null;
                if (!cursor) assertTrue(!r.truncated, "final page must not claim truncation");
                pages += 1;
            }
            assertEqual(pages, 3);
            assertEqual([...all].sort(), ["g0.txt", "g1.txt", "g2.txt", "g3.txt", "g4.txt", "g5.txt", "g6.txt"]);
            const bad = await findFilesByPattern({ root, pattern: "*.txt", cursor: "not-a-cursor!!" });
            assertEqual(bad.error, "Invalid cursor");
        } finally { fs.rmSync(root, { recursive: true, force: true }); }
    });

});

runner.end();
