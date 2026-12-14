import * as path from "path";

export default function getJsonUtils({ writeFileSync, fileExists, writeFile, readFile, mkdirSync })  {

    function parseValidatedJSON(inputValue) {

        try {

            return JSON.parse(inputValue);

        } catch (err) {

            return inputValue;

        }

    }

    function createJsonFileObject(targetPath, fileName) {

        class JsonFile {

            constructor(targetPath, fileName) {
                this.targetPath = targetPath;
                this.fileName = fileName;
                this.filePath = path.join(this.targetPath, this.fileName);
                if (!fileExists(this.targetPath)) {
                    mkdirSync(this.targetPath);
                }
                if (!fileExists(this.filePath)) {
                    writeFileSync(this.filePath, `[]`);
                }
            }

            async getSavedData() {
                let readResult = await readFile(this.filePath);
                // A failed read (missing/unreadable file) yields no data; report null instead
                // of throwing a JSON parse error on undefined.
                if (!readResult || !readResult.result) {
                    return null;
                }
                return JSON.parse(readResult.data);
            }

            async addData(data, newData = false) {
                // Accept a single item or an array of items.
                let savedData = newData ? [] : (await this.getSavedData() || []);
                let items = Array.isArray(data) ? data : [data];

                return await writeFile(this.filePath, JSON.stringify([...savedData, ...items], null, 4))
            }

            async clearData() {
                return await this.addData([], true);
            }

        }

        return new JsonFile(targetPath, fileName);
    }

    return {
        parseValidatedJSON,
        createJsonFileObject
    }
}

