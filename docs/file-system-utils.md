## Module: `file-system-utils`

This module provides a secure wrapper around Node.js `fs` and `path` operations. It enforces a permission-based access control system defined by `userAllowedPaths`. All operations check if the target path is within the allowed paths and if the user has the specific permission (read, write, delete, execute) for that path.

**Security & Error Handling:**

To ensure data safety and strict access control, all file system operations are governed by the `userAllowedPaths` configuration. If a requested path is not explicitly included in this list, or if the user lacks the necessary permission (read, write, delete, or execute) for that path, the function will immediately **throw an Error** with the message `"Denied Access Error"`.

*   **No Silent Failures:** Functions will never return `undefined` or a failure object to indicate permission denial. This design choice ensures that security breaches are never accidentally ignored.
*   **Boundary-Safe Path Containment:** A path is only considered "contained" in an allowed root when it is the root itself or a true child of it (i.e., the root followed by a path separator). A sibling like `F:/foobar` is **not** covered by a permission granted for `F:/foo`. On Windows, comparisons are case-insensitive.
*   **Required Error Handling:** Consumers of this library **must** wrap their file system calls in `try/catch` blocks to handle potential permission errors gracefully.
*   **Automatic Safe Path Resolution:** If no `userAllowedPaths` are provided (or an empty array is passed), the library automatically initializes a secure set of writable paths. This includes:
    *   The user's Home Directory.
    *   The Application Data directory (e.g., `~/.config` on Linux/Mac, `%APPDATA%` on Windows).
    *   Secondary drives (excluding the primary OS partition on Windows).
    *   Removable media (mounted volumes on macOS/Linux).
    
    This ensures that the application always operates within a safe, user-writable context by default, preventing accidental access to protected system files.

### Testing the Module

To run the tests for this module, ensure you are in the project root directory and execute the following command:

```bash
npm run test-file-system
```

### API Reference

#### 1. `getUserAllowedPathsByPermissionType(permissionType)`

Returns an array of all allowed paths that grant the specified permission type.

*   **Arguments:**
    *   `permissionType` (`string`): The type of permission to filter by. Common values: `"read"`, `"write"`, `"delete"`, `"execute"`.
*   **Returns:**
    *   `Array<Object>`: An array of permission objects (from the internal `Map`) that have the requested permission set to `true`.
*   **Throws:**
    *   None.

#### 2. `getUserAllowedPaths()`

Returns an array of all allowed paths configured for the user.

*   **Arguments:**
    *   None.
*   **Returns:**
    *   `Array<Object>`: An array of permission objects containing `path`, `read`, `write`, `delete`, and `execute` properties.
*   **Throws:**
    *   None.

#### 3. `getUserFsPermission(dirPath)`

Determines if a specific path falls within any of the user's allowed paths and returns the permissions for that path.

*   **Arguments:**
    *   `dirPath` (`string`): The file or directory path to check.
*   **Returns:**
    *   `Object` | `undefined`: The permission object for the containing allowed path, or `undefined` if the path is not within any allowed root.
*   **Throws:**
    *   None.

#### 4. `checkDirPathPermissions(dirPath, permissionType)`

A convenience function to check if a specific path has a specific permission.

*   **Arguments:**
    *   `dirPath` (`string`): The file or directory path to check.
    *   `permissionType` (`string`): The permission to check (e.g., `"read"`, `"write"`).
*   **Returns:**
    *   `boolean`: `true` if the path is allowed and has the permission; `false` otherwise.
*   **Throws:**
    *   None.

#### 5. `mimeTypes`

A constant object mapping file extensions to their MIME types.

*   **Arguments:**
    *   None.
*   **Returns:**
    *   `Object`: An object where keys are extensions (e.g., `"jpg"`) and values are MIME types (e.g., `"image/jpeg"`).
*   **Throws:**
    *   None.

#### 6. `baseName(fileName, ...args)`

Returns the last portion of a path, similar to `path.basename`.

*   **Arguments:**
    *   `fileName` (`string`): The path to process.
    *   `...args` (`string`): Additional arguments passed to `path.basename` (e.g., suffix to remove).
*   **Returns:**
    *   `string`: The base name of the file.
*   **Throws:**
    *   `Error`: Only if the `fileName` exists in the filesystem and the user lacks "read" permission. If the file does not exist or is a pure string, it proceeds without checking permissions.

#### 7. `fileExists(fileName)`

Checks if a file or directory exists at the given path.

*   **Arguments:**
    *   `fileName` (`string`): The path to check.
*   **Returns:**
    *   `boolean`: `true` if it exists, `false` if it does not.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 8. `isFile(p)`

Checks if the given path is a file.

*   **Arguments:**
    *   `p` (`string`): The path to check.
*   **Returns:**
    *   `boolean`: `true` if it is a file, `false` otherwise.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 9. `isDirectory(dirPath)`

Checks if the given path is a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to check.
*   **Returns:**
    *   `boolean`: `true` if it is a directory, `false` otherwise.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 10. `getParentDir(filePath)`

Returns the parent directory of the given file path.

*   **Arguments:**
    *   `filePath` (`string`): The file path.
*   **Returns:**
    *   `string` | `null`: The parent directory path, `null` if it doesn't exist (or root).
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 11. `getFileExt(filePath)`

Returns the file extension of the given path.

*   **Arguments:**
    *   `filePath` (`string`): The file path.
*   **Returns:**
    *   `string`: The file extension (including the dot, e.g., `.txt`).
*   **Throws:**
    *   None. (Note: This function does *not* check permissions in the current code).

#### 12. `readdir(dirPath, options)`

Asynchronously reads the contents of a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
    *   `options` (`Object`): Options for `fs.promises.readdir` (default: `{ encoding: "utf8" }`).
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "success", result: true, message: string, data: Array<string> }`
        *   On failure: `{ status: "failed", result: false, message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 13. `readdirSync(dirPath, options)`

Synchronously reads the contents of a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
    *   `options` (`Object`): Options for `fs.readdirSync` (default: `{ encoding: "utf8" }`).
*   **Returns:**
    *   `Object`:
        *   On success: `{ status: "success", result: true, message: string, data: Array<string> }`
        *   On failure: `{ status: "failed", result: false, message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 14. `mkdir(dirPath, options)`

Asynchronously creates a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the new directory.
    *   `options` (`Object`): Options for `fs.promises.mkdir` (default: `{ recursive: true }`).
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "write" permission.

#### 15. `mkdirSync(dirPath, options)`

Synchronously creates a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the new directory.
    *   `options` (`Object`): Options for `fs.mkdirSync` (default: `{ recursive: true }`).
*   **Returns:**
    *   `Object`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "write" permission.

#### 16. `deleteDir(dirPath, options)`

Asynchronously deletes a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory to delete.
    *   `options` (`Object`): Options for `fs.promises.rm` (default: `{ recursive: true }`).
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 17. `deleteDirSync(dirPath, options)`

Synchronously deletes a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory to delete.
    *   `options` (`Object`): Options for `fs.rmSync` (default: `{ recursive: true }`).
*   **Returns:**
    *   `Object`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 18. `readFile(filePath, options)`

Asynchronously reads the content of a file.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
    *   `options` (`Object`): Options for `fs.promises.readFile` (default: `{ encoding: "utf8" }`).
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ result: true, status: "success", message: string, data: string | Buffer }`
        *   On failure: `{ result: false, status: "failed", message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 19. `readFileSync(filePath, options)`

Synchronously reads the content of a file.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
    *   `options` (`Object`): Options for `fs.readFileSync` (default: `{ encoding: "utf8" }`).
*   **Returns:**
    *   `Object`:
        *   On success: `{ result: true, status: "success", message: string, data: string | Buffer }`
        *   On failure: `{ result: false, status: "failed", message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 20. `writeFile(filePath, data, options)`

Asynchronously writes data to a file.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
    *   `data` (`string` | `Buffer`): The data to write.
    *   `options` (`Object`): Options for `fs.promises.writeFile` (default: `{ encoding: "utf8" }`).
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ result: true, status: "success", message: string }`
        *   On failure: `{ result: false, status: "failed", message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "write" permission.

#### 21. `writeFileSync(filePath, data, options)`

Synchronously writes data to a file.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
    *   `data` (`string` | `Buffer`): The data to write.
    *   `options` (`Object`): Options for `fs.writeFileSync` (default: `{ encoding: "utf8" }`).
*   **Returns:**
    *   `Object`:
        *   On success: `{ result: true, status: "success", message: string }`
        *   On failure: `{ result: false, status: "failed", message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "write" permission.

#### 22. `deleteFile(filePath)`

Asynchronously deletes a file.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "successful", result: true, message: string }`
        *   On failure: `{ status: "unchanged", result: false, message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 23. `deleteFileSync(filePath)`

Synchronously deletes a file.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
*   **Returns:**
    *   `Object`:
        *   On success: `{ result: true, status: "success", message: string }`
        *   On failure: `{ result: false, status: "failed", message: string, reason: string }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 24. `getFileSize(filePath)`

Asynchronously gets the size of a file in bytes.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
*   **Returns:**
    *   `Promise<number>` | `Promise<false>`: The size in bytes, or `false` if the file does not exist.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 25. `isFileEmpty(filePath, options)`

Asynchronously checks if a file is empty.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
    *   `options` (`Object`): Options for reading the file.
*   **Returns:**
    *   `Promise<boolean>`: `true` if the file is empty, `false` if it has content.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 26. `isFileEmptySync(filePath, options)`

Synchronously checks if a file is empty.

*   **Arguments:**
    *   `filePath` (`string`): The path to the file.
    *   `options` (`Object`): Options for reading the file.
*   **Returns:**
    *   `boolean`: `true` if the file is empty, `false` if it has content.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 27. `isDirectoryEmpty(dirPath, options)`

Asynchronously checks if a directory is empty.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
    *   `options` (`Object`): Options for reading the directory.
*   **Returns:**
    *   `Promise<boolean>`: `true` if the directory is empty, `false` otherwise.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 28. `isDirectoryEmptySync(dirPath, options)`

Synchronously checks if a directory is empty.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
    *   `options` (`Object`): Options for reading the directory.
*   **Returns:**
    *   `boolean`: `true` if the directory is empty, `false` otherwise.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 29. `getAllFilesFromDirectory(dirPath, fileExt)`

Asynchronously retrieves a list of files in a directory, optionally filtered by extension.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
    *   `fileExt` (`string`): Optional extension filter (e.g., `".txt"`).
*   **Returns:**
    *   `Promise<Array<string>>`: An array of filenames (not full paths).
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 30. `getAllFilesFromDirectorySync(dirPath, fileExt)`

Synchronously retrieves a list of files in a directory, optionally filtered by extension.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
    *   `fileExt` (`string`): Optional extension filter (e.g., `".txt"`).
*   **Returns:**
    *   `Array<string>`: An array of filenames (not full paths).
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 31. `getAllDirsFromDirectory(dirPath)`

Asynchronously retrieves a list of subdirectories in a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
*   **Returns:**
    *   `Promise<Array<string>>`: An array of subdirectory names.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 32. `getAllDirsFromDirectorySync(dirPath)`

Synchronously retrieves a list of subdirectories in a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The path to the directory.
*   **Returns:**
    *   `Array<string>`: An array of subdirectory names.
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 33. `getAllFilesRecursively(dirPath, excludedFolders, onProgress)`

Asynchronously retrieves all files in a directory tree.

*   **Arguments:**
    *   `dirPath` (`string`): The root directory.
    *   `excludedFolders` (`Array<string>`): Names of folders to skip.
    *   `onProgress` (`Function`, optional): see **Progress callback** below — fires once per visited entry.
*   **Returns:**
    *   `Promise<Array<Object>>`: An array of file objects with `name`, `parentDir`, `fileType`, `path`, and `includedFiles` (if directory).
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 34. `getAllFilesRecursivelySync(dirPath, excludedFolders)`

Synchronously retrieves all files in a directory tree.

*   **Arguments:**
    *   `dirPath` (`string`): The root directory.
    *   `excludedFolders` (`Array<string>`): Names of folders to skip.
*   **Returns:**
    *   `Array<Object>`: An array of file objects with `name`, `parentDir`, `fileType`, `path`, and `includedFiles` (if directory).
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "read" permission.

#### 35. `deleteAllFilesInDirPath(dirPath, recursive, onProgress)`

Asynchronously deletes all files in a directory, optionally recursing into subdirectories.

*   **Arguments:**
    *   `dirPath` (`string`): The root directory.
    *   `recursive` (`boolean`, optional): If `true`, deletes files in subdirectories too. Defaults to `false` (recursion is explicit opt-in).
    *   `onProgress` (`Function`, optional): see **Progress callback** below — fires once per deleted file.
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, errorMessages: Array<string> }` (failures inside subdirectories are propagated to the overall result)
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 36. `deleteAllDirsInDirPath(dirPath, options, onProgress)`

Asynchronously deletes all subdirectories in a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The root directory.
    *   `options` (`Object`): Options for deletion.
    *   `onProgress` (`Function`, optional): see **Progress callback** below — fires once per subdirectory deleted.
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, errorMessages: Array<string> }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 37. `deleteAllInDirPath(dirPath, onProgress)`

Asynchronously deletes all files and directories inside a directory.

*   **Arguments:**
    *   `dirPath` (`string`): The root directory.
    *   `onProgress` (`Function`, optional): see **Progress callback** below — fires once per deleted entry (files pass then dirs pass).
*   **Returns:**
    *   `Promise<Object>`:
        *   On success (both file and directory passes succeed): `{ result: true, status: "success", message: string }`
        *   On failure (either pass fails): `{ result: false, status: "failed", errorMessages: Array<string> }` — error messages from both passes are merged
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 38. `deleteAllEmptyFilesInDirectory(dirPath, recursive, onProgress)`

Asynchronously deletes all empty files in a directory, optionally recursing.

*   **Arguments:**
    *   `dirPath` (`string`): The root directory.
    *   `recursive` (`boolean`, optional): If `true`, deletes empty files in subdirectories. Defaults to `false`.
    *   `onProgress` (`Function`, optional): see **Progress callback** below — fires once per empty file deleted.
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, errorMessages: Array<string> }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 39. `deleteAllEmptyDirsInDirectory(dirPath, recursive, onProgress)`

Asynchronously deletes all empty directories in a directory, optionally recursing.

*   **Arguments:**
    *   `dirPath` (`string`): The root directory.
    *   `recursive` (`boolean`, optional): If `true`, deletes empty directories in subdirectories. Defaults to `false`.
    *   `onProgress` (`Function`, optional): see **Progress callback** below — fires once per empty directory deleted.
*   **Returns:**
    *   `Promise<Object>`:
        *   On success: `{ status: "success", result: true, message: string }`
        *   On failure: `{ status: "failed", result: false, message: string, errorMessages: Array<string> }`
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "delete" permission.

#### 40. `getMimeType(file)`

Gets the MIME type for a file based on its extension.

*   **Arguments:**
    *   `file` (`string`): The file path or filename.
*   **Returns:**
    *   `string` | `null`: The MIME type, or `null` if the extension is not found in the `mimeTypes` map.
*   **Throws:**
    *   `Error`: If the path is provided, exists in the filesystem, is a directory, or if a filename is provided without an extension.

#### 41. `getFileExtensionsByMimeType(mimeType)`

Gets all file extensions associated with a specific MIME type.

*   **Arguments:**
    *   `mimeType` (`string`): The MIME type (e.g., `"image/png"`).
*   **Returns:**
    *   `Array<string>`: An array of extensions (e.g., `["png"]`).
*   **Throws:**
    *   None.

#### 42. `getSpecifiedExt(url, fileExtensions)`

Finds the first extension from a list that appears in the URL.

*   **Arguments:**
    *   `url` (`string`): The URL or filename.
    *   `fileExtensions` (`Array<string>`): List of extensions to check.
*   **Returns:**
    *   `string`: The first matching extension found in the URL.
*   **Throws:**
    *   None.

#### 43. `createDirPath(...args)`

Asynchronously creates a directory path if it does not exist.

*   **Arguments:**
    *   `...args` (`string`): Parts of the path to join and create. (A single array of parts is also accepted.)
*   **Returns:**
    *   `Promise<string>`: The created directory path, normalized to forward slashes (`/`).
*   **Throws:**
    *   `Error`: If the path is not allowed or lacks "write" permission.

#### 44. `appendFile(filePath, data, options)`

Asynchronously appends data to a file, creating it when missing (the write API's missing half — JSONL logs without read-modify-write).

*   **Arguments:**
    *   `filePath` (`string`): The file to append to.
    *   `data` (`string`): The data to append.
    *   `options` (`Object`, optional): `{ encoding }` (default `"utf8"`).
*   **Returns:**
    *   `Promise<Object>`: `{ result: boolean, status: "success" | "failed", message: string, reason? }`.
*   **Throws:**
    *   `Error` (`Denied Access Error`): if the path lacks "write" permission.

#### 45. `appendFileSync(filePath, data, options)`

Synchronous variant of `appendFile`; same contract. (`isSync` in the MCP catalog — never registered over the wire, where the async counterpart serves it.)

#### 46. `searchInFiles({ path, pattern, filePattern, caseSensitive, contextLines, maxMatches, maxPerFile, excludedDirs, maxFileSizeBytes, cursor, onProgress })`

Regex search over a permission-gated directory tree ("r" permission on `path`). Zero-dependency (`RegExp` + `fs`).

*   **Arguments (options object):**
    *   `path` (`string`): root directory to search.
    *   `pattern` (`string`): JavaScript regular expression, matched per line.
    *   `filePattern` (`string`, optional): glob over **file base names** (subset below) — e.g. `"*.ts"`, `"**/*.test.js"` (the `**/` prefix is allowed but base names never contain `/`, so it is effectively `*.test.js`).
    *   `caseSensitive` (`boolean`, optional): default `false`.
    *   `contextLines` (`number`, optional): include `context` (before + the match + after) on each match. Default `0`.
    *   `maxMatches` (`number`, optional): matches per page / total cap, default `200`.
    *   `maxPerFile` (`number`, optional): per-file cap, default `50`.
    *   `excludedDirs` (`string[]`, optional): directory **names** skipped anywhere in the tree (e.g. `["node_modules", ".git"]`).
    *   `maxFileSizeBytes` (`number`, optional): files larger than this are skipped (default `2,000,000`).
    *   `cursor` (`string`, optional): continuation cursor (mission #6d) — `"start"` for page 0 or the `nextCursor` from a previous page. **Omitted = legacy behavior bit-for-bit.** When paginating, one probe match is collected past the page so `truncated`/`nextCursor` report only MORE ACTUALLY REMAINING (no boundary false-positive). Pages come back in walk order.
    *   `onProgress` (`Function`, optional): see **Progress callback** below — fires once per scanned file.
*   **Returns:**
    *   `Promise<{ matches: Array<{ file: string, line: number, text: string, context?: string[] }>, truncated: boolean, filesScanned: number, nextCursor?: string, error?: string }>`
    *   `file` is **relative to the searched root**, forward-slash separated. `truncated` is `true` when a cap cut results (without `cursor` this means `maxMatches`/`maxPerFile`; with `cursor` it means more matches remain after this page). Binary files (NUL byte in content) are skipped. Invalid regex, invalid cursor, or a walk failure sets `error` instead of throwing (permission violations still throw `Denied Access Error`). `nextCursor` appears only when `cursor` was passed and more matches remain; following it to the end terminates with a final page carrying `truncated: false` and no cursor.

#### 47. `findFilesByPattern({ root, pattern, excludedDirs, maxResults, cursor })`

Glob file discovery ("r" permission on `root`).

*   **Arguments (options object):**
    *   `root` (`string`): directory to walk.
    *   `pattern` (`string`): glob. Without `/` it matches **base names at any depth** (`"*.js"` finds `src/a.js`); with `/` it matches the root-relative path (`"src/**/*.ts"`).
    *   `excludedDirs` (`string[]`, optional): directory names to skip anywhere.
    *   `maxResults` (`number`, optional): results per page / cap, default `1000`.
    *   `cursor` (`string`, optional): continuation cursor (mission #6d) — `"start"` for page 0 or a previous `nextCursor`. **Omitted = legacy behavior bit-for-bit** (sorted, capped, no `nextCursor`). Paginated pages come back in **walk order** (a partial page cannot be globally sorted without the full set); invalid cursor → `error` field.
*   **Returns:**
    *   `Promise<{ matches: string[], truncated: boolean, nextCursor?: string, error?: string }>` — root-relative, forward-slash separated; **sorted** when not paginating, **walk order** when paginating (both deterministic for an unchanged tree).
*   **Glob subset (shared with `searchInFiles` `filePattern`):** `*` matches within one path segment, `?` a single non-separator character, `**` across segments (`**/` also matches the root itself). Braces, character classes, and extended globs are **not** supported — every other character is literal. The matcher is hand-rolled and identical on every Node version (deliberately not `fs.globSync`, whose feature set changes across versions) so results are deterministic from Node 18 upward.

#### Progress callback (`onProgress`) — shared

Six long-running operations accept an optional trailing `onProgress` callback (mission #6b): `getAllFilesRecursively`, `searchInFiles` (option), `deleteAllFilesInDirPath`, `deleteAllDirsInDirPath`, `deleteAllInDirPath`, `deleteAllEmptyFilesInDirectory`, `deleteAllEmptyDirsInDirectory`.

*   Invoked once per processed unit: `onProgress({ unit: "file" | "dir", phase: "scan" | "delete", path })`.
*   It **may fire many times** (once per file on a big tree) — the callback must be cheap; throttling is the consumer's job. Over the MCP wire the server's reporter throttles and converts these into standard `notifications/progress` frames (see `mcp/README.md`).
*   Exceptions thrown by the callback are swallowed — progress is best-effort and can never break the underlying operation.
*   Return values are ignored. The sync twins (`getAllFilesRecursivelySync`) do not take a callback (progress needs an async delivery channel).

#### Glob subset (shared)

Documented once, referenced by both tools above:

| Token | Matches |
|---|---|
| `*` | any run of characters except `/` |
| `?` | a single character except `/` |
| `**` | any characters including `/` (`**/name` searches every depth; `**/` matches the root) |
| anything else | literal |

#### Tree-walk semantics (shared)

Both `searchInFiles` and `findFilesByPattern` use the same depth-first walker (`readdir` with `withFileTypes`):

*   **Symlinks and junctions are not followed.** A link entry is neither a walked directory nor a reported file, so results never traverse out of the granted root through a link (defense-in-depth on top of the root's `r` permission), and link loops cannot hang or blow up a search. Consequence: files reachable *only* through a symlink/junction are not found. Verified 2026-12-17 with a junction loop (`loop →` its own root) returning normal results in ~1 ms.
*   Early-exit is fail-safe: hitting `maxMatches`/`maxResults` aborts the walk immediately (`truncated: true`) rather than scanning the whole tree and trimming afterward.

#### `tree({ root, depth = Infinity, includeFiles = true, includeSizes = false, excludedDirs = [], maxEntries = 1000 })`

Permission-gated (`r` on `root`) structural overview in one call — what `readdir` is for a directory, for a whole subtree. Returns `{ root (resolved, forward slashes), entries, entryCount, truncated, error? }`.

*   `entries` is a **nested** array: every node is `{ name, path, type: "dir"|"file" }` with `children` on directories; `path` is **relative to `root`, forward slashes** (same convention as `findFilesByPattern`).
*   Sorting is deterministic: directories first, then name, case-insensitive (Windows-friendly).
*   `depth` caps recursion — a directory at the cap is marked `truncated: true` and carries no `children` (`depth: 1` lists only the top level).
*   `excludedDirs` skips directories by name anywhere in the tree; `includeFiles: false` returns directories only.
*   `maxEntries` (default 1000) caps total nodes: the walk aborts immediately and `truncated: true` (fail-safe, same philosophy as `maxResults`).
*   `includeSizes: true` adds `size` (bytes) to file entries; a file that vanishes mid-walk gets `size: null`.
*   Symlinks/junctions are skipped exactly like the shared walker above (no link-escape, no loops). A directory that cannot be read mid-flight stops that branch and reports `error` on the result instead of failing the call.
*   Outside the granted paths: `Denied Access Error` (thrown — like every gated fs call).