/**
 * Embedding Service
 * 
 * Handles generation of vector embeddings via Gemini and 
 * vector similarity search in PostgreSQL (pgvector).
 */

import { GoogleGenAI } from "@google/genai";
import { PrismaClient } from "@prisma/client";


const prisma = new PrismaClient();

// Configuration
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const EMBEDDING_MODEL = "text-embedding-004";

// Initialize Gemini client
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

export const embeddingService = {
    /**
     * Generate vector embedding for a given text
     */
    async generateEmbedding(text: string): Promise<number[]> {
        if (!ai) {
            throw new Error("Gemini API key not configured");
        }

        try {
            const response = await ai.models.embedContent({
                model: EMBEDDING_MODEL,
                contents: text,
            });

            // Handle potential response structure variations or type mismatch
            const respAny = response as any;
            const embedding = respAny.embedding?.values || respAny.embeddings?.[0]?.values;
            if (!embedding) {
                throw new Error("No embedding returned from Gemini API");
            }

            return embedding;
        } catch (error) {
            console.error("Error generating embedding:", error);
            throw error;
        }
    },

    /**
     * TAREA 2: Implementa una función que reciba el resumen en texto de una ruta finalizada,
     * utilice el modelo text-embedding-004 de Vertex AI para generar el vector de 768 dimensiones, 
     * y lo guarde en la tabla LogisticsMemory usando consultas SQL raw de Prisma.
     */
    async storeLogisticsMemory(data: {
        origen: string;
        destino: string;
        vehiculo: string;
        litros_combustible: number;
        kg_co2: number;
        summary: string;
    }): Promise<void> {
        try {
            const embedding = await this.generateEmbedding(data.summary);

            // Using pgvector array literal format: '[1,2,3...]'
            const vectorString = `[${embedding.join(',')}]`;

            await prisma.$executeRawUnsafe(`
                INSERT INTO "LogisticsMemory" (id, origen, destino, vehiculo, litros_combustible, kg_co2, embedding)
                VALUES (
                    gen_random_uuid(),
                    $1,
                    $2,
                    $3,
                    $4,
                    $5,
                    $6::vector
                )
            `, data.origen, data.destino, data.vehiculo, data.litros_combustible, data.kg_co2, vectorString);

            console.log(`🧠 Indexed LogisticsMemory for route ${data.origen} -> ${data.destino}`);
        } catch (error) {
            console.error("Error storing logistics memory:", error);
            throw error;
        }
    },

    /**
     * Search for similar LogisticsMemory entries using vector similarity
     */
    async searchLogisticsMemory(queryText: string, limit: number = 3): Promise<Array<{
        id: string;
        origen: string;
        destino: string;
        vehiculo: string;
        litros_combustible: number;
        kg_co2: number;
        similarity: number;
    }>> {
        try {
            const embedding = await this.generateEmbedding(queryText);
            const vectorString = `[${embedding.join(',')}]`;

            // Cosine distance operator is <=>
            // Query vector using $1 for pgvector comparison
            const results = await prisma.$queryRawUnsafe(`
                SELECT 
                    id, 
                    origen, 
                    destino,
                    vehiculo,
                    litros_combustible,
                    kg_co2,
                    1 - (embedding <=> $1::vector) as similarity
                FROM "LogisticsMemory"
                WHERE embedding IS NOT NULL
                ORDER BY embedding <=> $1::vector
                LIMIT $2
            `, vectorString, limit);

            return results as any;
        } catch (error) {
            console.error("Error searching logistics memory routes:", error);
            return [];
        }
    }
};
