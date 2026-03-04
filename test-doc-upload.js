const fs = require('fs');

const run = async () => {
    try {
        const fileContent = fs.readFileSync('/Users/felipevicencio/Desktop/Booster-2.0/docs/Servicios_Especializados_TRL10.pdf');
        const fileBase64 = fileContent.toString('base64');

        console.log("File loaded. Sending request...");

        const response = await fetch('http://localhost:3001/api/documents/process', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                originalFileName: 'Servicios_Especializados_TRL10.pdf',
                docType: 'OTHER',
                fileBase64: fileBase64,
                mimeType: 'application/pdf',
                fileSizeBytes: fileContent.length
            })
        });

        const data = await response.json();
        console.log("Response:", JSON.stringify(data, null, 2));

        if (data.success && data.data && data.data.id) {
            console.log("\nPolling for results...");
            const docId = data.data.id;

            for (let i = 0; i < 20; i++) {
                await new Promise(r => setTimeout(r, 2000));
                let statJson = {};
                try {
                    const pollResp = await fetch(`http://localhost:3001/api/documents/processed/${docId}/status`);
                    statJson = await pollResp.json();
                    console.log(`Status [${i}]:`, statJson.data?.status || statJson);
                } catch (e) { }
                if (statJson.data?.status === 'COMPLETED' || statJson.data?.status === 'FAILED') {
                    const finalResp = await fetch(`http://localhost:3001/api/documents/processed/${docId}`);
                    const finalData = await finalResp.json();
                    console.log("\nFinal Data:\n", JSON.stringify(finalData, null, 2));
                    break;
                }
            }
        }
    } catch (e) {
        console.error(e);
    }
};

run();
