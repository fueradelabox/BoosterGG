/**
 * Embedding Service
 * 
 * Handles generation of vector embeddings via Gemini and 
 * vector similarity search in PostgreSQL (pgvector).
 */

import { GoogleGenAI } from "@google/genai";
import { PrismaClient } from "@prisma/client";
import { env } from "../config/env.js";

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
     * Store a route embedding in the database
     */
    async indexRoute(data: {
        routeId: string;
        origin: string;
        destination: string;
        summary: string;
        metadata?: any;
    }): Promise<void> {
        try {
            const embedding = await this.generateEmbedding(data.summary);

            // Format vector for PostgreSQL (string representation)
            // vector(768) format: '[0.1, 0.2, ...]'
            const vectorString = `[${embedding.join(',')}]`;

            // Use raw query to insert vector data type
            await prisma.$executeRaw`
                INSERT INTO "RouteEmbedding" (id, "routeId", origin, destination, summary, embedding, metadata, "createdAt")
                VALUES (
                    ${crypto.randomUUID()},
                    ${data.routeId},
                    ${data.origin},
                    ${data.destination},
                    ${data.summary},
                    ${vectorString}::vector,
                    ${data.metadata},
                    NOW()
                )
            `;

            console.log(`🧠 Indexed route embedding for ${data.routeId}`);
        } catch (error) {
            console.error("Error indexing route:", error);
            throw error;
        }
    },

    /**
     * Search for similar routes using vector similarity (cosine distance)
     */
    async findSimilarRoutes(text: string, limit: number = 3): Promise<Array<{
        id: string;
        summary: string;
        metadata: any;
        similarity: number;
    }>> {
        try {
            const embedding = await this.generateEmbedding(text);
            const vectorString = `[${embedding.join(',')}]`;

            // Cosine distance operator is <=>
            // Similarity = 1 - distance
            const results = await prisma.$queryRaw`
                SELECT 
                    id, 
                    summary, 
                    metadata, 
                    1 - (embedding <=> ${vectorString}::vector) as similarity
                FROM "RouteEmbedding"
                ORDER BY embedding <=> ${vectorString}::vector
                LIMIT ${limit}
            `;

            return results as Array<{
                id: string;
                summary: string;
                metadata: any;
                similarity: number;
            }>;
        } catch (error) {
            console.error("Error searching similar routes:", error);
            // Return empty array instead of throwing to avoid breaking main flow
            return [];
        }
    }
};
