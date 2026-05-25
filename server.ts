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
    //The page param should be iterated until the final page
      const response =await ai.models.generateContent({
        model: "gemini-2.5-flash",
         contents: `Generate an SQL database schema and by visiting this url "${theme}" and get the names, img src and dates for each item on the page. 
        The response must be a JSON object with the following structure:
        {
          "worldname": "Name of the content",
          "description": "Short description",
          "schema": [
            {
              "tableName": "string",
              "columns": [
                { "person_name": "string", "type": "string", "description": "short purpose" },
                { "image_url": "string", "type": "string", "description": "short purpose" },
                { "published_date": "string", "type": "string", "description": "short purpose" }
              ],
              "createStatement": "Full SQL CREATE TABLE statement"
            }
          ],
          "seedData": "Complete string of SQL INSERT statements to populate the tables with at least 100 rows across all tables.",
          "sampleQueries": [
            { "label": "Query purpose", "sql": "SQL SELECT statement" }
          ]
        }`,         
        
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
      } )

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


  const remotePool = new Pool({
  //connectionString: process.env.DATABASE_URL,
    user: 'postgres', 
    host: '34.2.61.219',  
    database: 'personsdb',
    password: process.env.CLOUD_PASS!,
    port: 5432,
    // If using SSL (recommended for cloud):
    ssl: { rejectUnauthorized: false } 
});  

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
           
            const remoteClient = await remotePool.connect();       
            await remoteClient.query(insertQuery, values); 
            remoteClient.release();
        }

        console.log("Migration successful!");
    } catch (err) {
        console.error("Error during migration:", err);
    } finally {
        localClient.release();        
        await localPool.end(); 
        await remotePool.end(); 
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