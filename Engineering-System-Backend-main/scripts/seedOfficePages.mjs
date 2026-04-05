import dotenv from "dotenv";
import connectDB from "../src/config/database.js";
import OfficeRecord from "../src/modules/officeRecords/models/officeRecord.model.js";
import { OFFICE_KEYS, PAGE_KEYS } from "../src/modules/officeRecords/constants/officeRecords.constants.js";

dotenv.config();

const DEFAULT_PAGE_BY_OFFICE = {
  nashr: ["Tahsilat", "Bay3Krassat", "Tiba3aMozakrat", "ByanatAlmashro3", "IstkmalByanat", "IdafaShorot"],
  oqood: ["Ejra2at", "TasjilAlMawqifAlMali", "ByanatAlmashro3Oqood", "TasjilByanAlMashro3"],
  siyana: ["SiyanaBayan"],
  tawridat: ["TasjilAlMawqifAlHali", "MutabaatAlTaswyat", "ByanAwamarTawrid", "NamozhajDaribatAlMabiaat", "MutabaatAlTaqarir"],
  mashtarawat: ["MohamatAlModirMashtarawat", "MohamatAlMowazafMashtarawat", "ByanatAlmashro3at", "MahdarEjra2at"],
  mizaniya: ["ByanAlTa3aqud", "TasjilAlMakhsamat"],
  hesabat: ["TasjilKhetabaatAlDaman", "MutabaatDukholWaKhuroojAlMustakhlasat", "AlTaqarir"],
};

const run = async () => {
  await connectDB();
  const operations = [];

  for (const officeKey of OFFICE_KEYS) {
    const pages = DEFAULT_PAGE_BY_OFFICE[officeKey] || [];
    for (const pageKey of pages) {
      if (!PAGE_KEYS.includes(pageKey)) continue;
      operations.push({
        updateOne: {
          filter: { officeKey, pageKey, projectCode: "TEMPLATE", isDeleted: false },
          update: {
            $setOnInsert: {
              officeKey,
              pageKey,
              projectCode: "TEMPLATE",
              title: `${officeKey}-${pageKey}`,
              status: "draft",
              metadata: { seeded: true },
            },
          },
          upsert: true,
        },
      });
    }
  }

  if (operations.length) {
    await OfficeRecord.bulkWrite(operations);
  }

  // eslint-disable-next-line no-console
  console.log(`Seed complete: ${operations.length} office page templates ensured.`);
  process.exit(0);
};

run().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("Failed to seed office pages:", err);
  process.exit(1);
});
