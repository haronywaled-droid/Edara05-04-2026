import path from "path";
import fs from "fs";

export const downloadFile = (req, res) => {
    let { filename } = req.params;
    
    // Decode the filename just in case it's double encoded
    try {
        filename = decodeURIComponent(filename);
    } catch (e) {
        // use as is
    }

    const filePath = path.join(
        process.cwd(),
        "uploads",
        filename
    );

    if (!fs.existsSync(filePath)) {
        console.error(`File not found: ${filePath}`);
        return res.status(404).json({ message: "File not found" });
    }

    // Use a sanitized name for the download
    const originalName = filename.includes('-') ? filename.split('-').slice(1).join('-') : filename;
    
    res.download(filePath, originalName, (err) => {
        if (err) {
            if (!res.headersSent) {
                res.status(500).json({ message: "Error downloading file" });
            }
        }
    });
};
