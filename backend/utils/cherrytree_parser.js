// cherrytree_parser.js
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

function parseCherryTree(filePath) {
    try {
        const absolutePath = path.resolve(filePath);
        
        // 1. Open the DB using Node's built-in sqlite module in read-only mode
        const db = new DatabaseSync(absolutePath, { readOnly: true });
        console.log(`[+] Successfully opened ${absolutePath}`);

        // 2. Fetch text content from 'node' table
        const nodes = db.prepare('SELECT node_id, name, txt FROM node').all();

        // 3. Fetch PNG binary images from 'image' table
        const images = db.prepare('SELECT node_id, offset, png FROM image').all();

        // 4. Map binary BLOBs to base64 strings attached to each node
        const parsedData = nodes.map(node => {
            const nodeImages = images
                .filter(img => img.node_id === node.node_id)
                .map(img => {
                    // node:sqlite returns BLOBs as Uint8Array. 
                    // We convert to a Node Buffer, then to a Base64 string.
                    const base64Data = Buffer.from(img.png).toString('base64');
                    return {
                        offset: img.offset,
                        base64: `data:image/png;base64,${base64Data}`
                    };
                });

            return {
                node_id: node.node_id,
                title: node.name,
                content: node.txt || '', 
                images: nodeImages
            };
        });

        db.close();
        console.log(`[+] Successfully extracted ${parsedData.length} nodes.`);
        return parsedData;

    } catch (error) {
        console.error('[-] Error parsing CherryTree file:', error.message);
        throw error;
    }
}

// ==========================================
// TEST BLOCK 
// ==========================================
if (require.main === module) {
    const testFile = 'test.ctb'; 
    if (fs.existsSync(testFile)) {
        const result = parseCherryTree(testFile);
        console.log(JSON.stringify(result[0], null, 2)); 
    } else {
        console.log(`Please place a CherryTree file named '${testFile}' in your workspace to test.`);
    }
}

module.exports = parseCherryTree;