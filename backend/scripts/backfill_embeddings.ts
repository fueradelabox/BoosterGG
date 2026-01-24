/**
 * Backfill Script for Route Embeddings
 * 
 * Creates dummy historical route data and generates embeddings
 * to populate the RAG vector store for testing.
 * 
 * Run with: npx tsx scripts/backfill_embeddings.ts
 */

import { embeddingService } from "../src/services/embedding.service.js";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DUMMY_ROUTES = [
    {
        origin: "Santiago, Chile",
        destination: "Valparaiso, Chile",
        summary: "Route via Ruta 68 (Autopista del Sol). Generally fast (1h 30m). CAUTION: Frequent fog near Zapata Tunnel in mornings. High traffic on Friday evenings. Tolls are expensive. Good for heavy cargo.",
        metadata: { duration: 90, traffic: "moderate", incidents: ["fog", "traffic"] }
    },
    {
        origin: "Santiago, Chile",
        destination: "Valparaiso, Chile",
        summary: "Alternative route via Ruta 5 Norte and La Calera. Longer duration (2h 10m) but avoids Ruta 68 congestion during holidays. Road quality is mixed. Recommended for hazardous cargo to avoid tunnel restrictions.",
        metadata: { duration: 130, traffic: "low", incidents: [] }
    },
    {
        origin: "San Antonio, Chile",
        destination: "Santiago, Chile",
        summary: "Route via Autopista del Sol (Ruta 78). Direct connection to port. High likelihood of theft in Melipilla area - strongly advise convoy or security escort. Road surface excellent. 1h 40m travel time.",
        metadata: { duration: 100, traffic: "normal", incidents: ["theft_risk"] }
    },
    {
        origin: "Concepcion, Chile",
        destination: "Santiago, Chile",
        summary: "Long haul via Ruta 5 Sur (500km). approx 6 hours. Heavy truck traffic. Major roadworks near Talca causing 30min delays. Multiple authorized rest stops available. Fuel efficiency optimal at night.",
        metadata: { duration: 360, traffic: "heavy", incidents: ["roadworks"] }
    }
];

async function main() {
    console.log("🚀 Starting embedding backfill...");

    // Determine target ID (placeholder or create real shipment if needed)
    // For RAG we just need the embedding exists with an ID.

    for (const route of DUMMY_ROUTES) {
        // Create a dummy ID for the route
        const routeId = crypto.randomUUID();

        console.log(`Processing: ${route.origin} -> ${route.destination}`);

        try {
            await embeddingService.indexRoute({
                routeId,
                origin: route.origin,
                destination: route.destination,
                summary: route.summary,
                metadata: route.metadata
            });
            console.log("✅ Indexed successfully");
        } catch (error) {
            console.error("❌ Failed to index:", error);
        }

        // Rate limit prevention
        await new Promise(r => setTimeout(r, 1000));
    }

    console.log("✨ Backfill complete!");
}

main()
    .catch(console.error)
    .finally(async () => {
        await prisma.$disconnect();
    });
