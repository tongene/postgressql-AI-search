import 'dotenv/config';
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { Pool } from "pg";
const ai = new GoogleGenAI({ 
  vertexai: true,
  project: process.env.GOOGLE_CLOUD_PROJECT!,
  location: "global",
});  

//replace script with = "dev": "tsx server.ts",
async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Safe Env Debug Endpoint
  app.get("/api/debug-env", (req, res) => {
    const keys = Object.keys(process.env);
    const apiKeysInfo = keys
      .filter(k => k.toLowerCase().includes("key") || k.toLowerCase().includes("gemini") || k.toLowerCase().includes("secret") || k.toLowerCase().includes("token") || k.toLowerCase().includes("url"))
      .map(k => {
        const val = process.env[k];
        return {
          key: k,
          exists: !!val,
          length: val ? val.length : 0,
          valuePrefix: val ? val.slice(0, 5) : "",
          valueSuffix: val ? val.slice(-5) : ""
        };
      });
    res.json({
      environment: process.env.NODE_ENV || "development",
      cwd: process.cwd(),
      all_keys_count: keys.length,
      api_keys_info: apiKeysInfo
    });
  });
  
  // API Routes
  app.post("/api/generate-database", async (req, res) => {
    const { theme } = req.body; 
    if (!theme) {
      return res.status(400).json({ error: "Theme is required" });
    }

    try {
    
    //https://ngxgroup.com/exchange/trade/equities/listed-companies/ - Company	Ticker	Sector	Date Listed	Date Incorporated
    ///https://ngxgroup.com/exchange/data/corporate-disclosures/
    //https://jiji.ng/vehicles -  brand ,  model , year , powertrain, battery_kwh , drive_type  , transmission, condition, price_ngn, location, duty_paid, color. For any of the items where a value is unknown, use null
    //https://jiji.ng/cars
    //https://ngxgroup.com/exchange/data/equities-price-list/ - use all aentries to get all items. - Company,	Previous Closing, Price,	Opening Price,	High,	Low,	Close, Change, Trades,	Volume,	Value,	Trade Date
    //https://www.cbn.gov.ng/Documents/circulars.html - changing page numbers and gettng the urls for each item
    //https://www.cbn.gov.ng/Documents/authdealerscirculars.html - changing page numbers and gettng the urls for each item
    //https://www.cbn.gov.ng/Documents/AML-CFT.html - changing page numbers and gettng the urls for each item
    //https://www.cbn.gov.ng/Documents/PaymentsSystemGuidelines.html - - changing page numbers and gettng the urls for each item
    //https://www.cbn.gov.ng/Documents/BSDGuidelinesNEW.html - changing page numbers and gettng the urls for each item
    //https://www.linkedin.com/jobs/search-results/?currentJobId=4413687108&keywords=nigeria&origin=BLENDED_SEARCH_RESULT_NAVIGATION_SEE_ALL&start=50
      const response =await ai.models.generateContent({
  model: "gemini-2.5-flash",
  contents: `
You are generating a complete SQL-ready database setup for a local machine.

First:
1. Generate a clean database name using the scraped website/company name as "worldName".
2. Generate SQL statements that:
   - CREATE DATABASE using the generated worldName
   - Connect/use the database
   - CREATE TABLE statements
3. The SQL must work on PostgreSQL running locally.

Then:
Visit this URL: "${theme}"

Requirements:
- Iterate through every paginated page until the final page.
- Scrape:
  - company name
  - disclosures
  - date submitted
- Normalize and structure the data properly.

The response MUST be valid JSON with this exact structure:

{
  "worldName": "generated_database_name",
  "description": "Short description of the scraped content",

  "databaseSetup": {
    "createDatabase": "CREATE DATABASE generated_database_name;",
    "connectDatabase": "\\\\c generated_database_name;",
    "fullSetupSQL": "Complete SQL setup including CREATE DATABASE, CREATE TABLE, indexes, constraints, and inserts"
  },

  "schema": [
    {
      "tableName": "string",
      "columns": [
        {
          "name": "company_name",
          "type": "TEXT",
          "description": "Company name"
        },
        {
          "name": "disclosures",
          "type": "TEXT",
          "description": "Disclosure information"
        },
        {
          "name": "date_submitted",
          "type": "DATE",
          "description": "Date submitted"
        }
      ],
      "createStatement": "Full PostgreSQL CREATE TABLE statement"
    }
  ],

  "seedData": "Complete SQL INSERT statements containing at least 100 rows of realistic data scraped from all pages.",

  "sampleQueries": [
    {
      "label": "Get latest disclosures",
      "sql": "SELECT * FROM disclosures ORDER BY date_submitted DESC LIMIT 10;"
    },
    {
      "label": "Search by company",
      "sql": "SELECT * FROM disclosures WHERE company_name ILIKE '%bank%';"
    },
    
    { "label": "Query purpose",
      "sql": "SQL SELECT statement"
    }
  ]
}

Rules:
- Use PostgreSQL syntax only.
- Include PRIMARY KEY and indexes where appropriate.
- Escape all apostrophes correctly.
- Ensure generated SQL runs locally without modification.
- The JSON response must contain only valid JSON and no markdown.
`,
   config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              worldName: { type: Type.STRING },
              description: { type: Type.STRING },
              schema: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    tableName: { type: Type.STRING },
                    columns: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          name: { type: Type.STRING },
                          type: { type: Type.STRING },
                          description: { type: Type.STRING }
                        }
                      }
                    },
                    createStatement: { type: Type.STRING }
                  },
                  required: ["tableName", "columns", "createStatement"]
                }
              },
              seedData: { type: Type.STRING },
              sampleQueries: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    sql: { type: Type.STRING }
                  }
                }
              }
            },
            required: ["worldName", "description", "schema", "seedData", "sampleQueries"]
          }
        }
}); 
      
      // await ai.models.generateContent({
      //   model: "gemini-2.5-flash",
      //    contents: `Generate an SQL database schema and by visiting this url "${theme}" and get the company name, disclosures and dates submitted for each item on the page. The page param should be iterated until the final page.
      //   The response must be a JSON object with the following structure:
      //   {
      //     "worldName": "Name of the content",
      //     "description": "Short description",
      //     "schema": [
      //       {
      //         "tableName": "string",
      //         "columns": [
      //           { "company_name": "string", "type": "string", "description": "short purpose" },
      //           { "disclosures": "string", "type": "string", "description": "short purpose" },
      //           { "date_submitted": "string", "type": "string", "description": "short purpose" }
      //         ],
      //         "createStatement": "Full SQL CREATE TABLE statement"
      //       }
      //     ],
             
        
     
      // } )

  const data = JSON.parse(response.text || "{}");
const localPool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'db_persons',
    password: process.env.LOCAL_PASS!,
    port: 5432,
});
await localPool.query(data.seedData)
//   await localPool.query(
//   "INSERT INTO wanted_persons(person_name, image_url, published_date) VALUES ($1, $2, $3)",
//    [
//     data.person_name,
//     data.image_url,
//     data.published_date
//   ]
// );
// const result = await localPool.query("SELECT NOW()");
// console.log(result.rows);
// 2. GCP VM Database Configuration


//   const remotePool = new Pool({
//   //connectionString: process.env.DATABASE_URL,
//     user: 'postgres', 
//     host: '34.2.61.219',  
//     database: 'personsdb',
//     password: process.env.CLOUD_PASS!,
//     port: 5432,
//     // If using SSL (recommended for cloud):
//     ssl: { rejectUnauthorized: false } 
// });  

async function migrateData() {
    const localClient = await localPool.connect(); 
  
    try {
       // console.log("Fetching data from local...");
        // Fetch data from a specific table
        const result = await localClient.query('SELECT * FROM wanted_persons');

        const rows = result.rows; 
        //console.log(`Moving ${rows.length} rows to GCP...`);
      
        for (let row of rows) {
            // Adjust the query to match your table structure
            const insertQuery = 'INSERT INTO dbt1(id, person_name, image_url, published_date) VALUES($1, $2, $3, $4)';
            const values = [row.id, row.person_name, row.image_url, row.published_date];    
           
            // const remoteClient = await remotePool.connect();       
            // await remoteClient.query(insertQuery, values); 
            // remoteClient.release();
        }

        console.log("Migration successful!");
    } catch (err) {
        console.error("Error during migration:", err);
    } finally {
        localClient.release();        
        await localPool.end(); 
       // await remotePool.end(); 
    }
}

migrateData(); 
res.json(data);     
  
    } catch (error: any) {
      console.error("Gemini Error:", error);
      res.status(500).json({ error: error.message });
    }
  });
 
  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({  
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares); 
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer(); 