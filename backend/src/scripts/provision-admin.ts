/**
 * Booster 2.0 — Enterprise IDP Provisioner
 * 
 * Resolves the "Split-Brain" identity issue by synchronizing
 * the admin user between Firebase Auth (cloud IAM) and
 * PostgreSQL (local database).
 * 
 * Usage (inside Docker):
 *   npx tsx src/scripts/provision-admin.ts
 */

import admin from 'firebase-admin';
import { PrismaClient } from '@prisma/client';
import { hash } from 'bcrypt';

// ── Configuration ──────────────────────────────────────────────
const ADMIN_EMAIL = 'admin@booster.cl';
const ADMIN_PASSWORD = 'Booster2024!';
const ADMIN_DISPLAY_NAME = 'Booster Admin';

// ── Initialize Firebase Admin ──────────────────────────────────
// Uses GOOGLE_APPLICATION_CREDENTIALS env var automatically
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
  });
}

const prisma = new PrismaClient();

async function main() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🔐 Enterprise IDP Provisioner — Booster 2.0');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`   Target: ${ADMIN_EMAIL}`);
  console.log('');

  // ── Step 1: Provision in Firebase Auth ─────────────────────
  let firebaseUid: string;

  try {
    // Try to find existing user
    const existingUser = await admin.auth().getUserByEmail(ADMIN_EMAIL);
    firebaseUid = existingUser.uid;
    console.log(`📌 Usuario encontrado en Firebase Auth (UID: ${firebaseUid})`);

    // Force password consistency
    await admin.auth().updateUser(firebaseUid, {
      password: ADMIN_PASSWORD,
      emailVerified: true,
      displayName: ADMIN_DISPLAY_NAME,
    });
    console.log('✅ Contraseña actualizada en Firebase Auth para consistencia absoluta.');

  } catch (error: any) {
    if (error.code === 'auth/user-not-found') {
      // User doesn't exist — create it
      console.log('⚠️  Usuario NO encontrado en Firebase Auth. Creando...');
      const newUser = await admin.auth().createUser({
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        emailVerified: true,
        displayName: ADMIN_DISPLAY_NAME,
      });
      firebaseUid = newUser.uid;
      console.log(`✅ Usuario CREADO en Firebase Auth (UID: ${firebaseUid})`);
    } else {
      console.error('❌ Error inesperado consultando Firebase Auth:', error.message);
      process.exit(1);
    }
  }

  // ── Step 2: Align PostgreSQL ───────────────────────────────
  console.log('');
  console.log('🗃️  Alineando PostgreSQL con Firebase UID...');

  const passwordHash = await hash(ADMIN_PASSWORD, 12);

  const user = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: {
      passwordHash,
      role: 'Admin',
      status: 'ACTIVE',
      name: ADMIN_DISPLAY_NAME,
    },
    create: {
      username: 'admin',
      email: ADMIN_EMAIL,
      passwordHash,
      name: ADMIN_DISPLAY_NAME,
      role: 'Admin',
      companyName: 'Booster Chile SpA',
      status: 'ACTIVE',
      preferences: {
        language: 'es',
        notifications: { email: true, inApp: true, sms: false },
        theme: 'dark',
      },
      certifications: [],
    },
  });

  console.log(`✅ PostgreSQL alineado — User ID: ${user.id}`);
  console.log(`   Role: ${user.role} | Status: ${user.status}`);
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🎯 RESULTADO FINAL');
  console.log(`   Firebase UID : ${firebaseUid}`);
  console.log(`   PostgreSQL ID: ${user.id}`);
  console.log(`   Email        : ${ADMIN_EMAIL}`);
  console.log(`   Password     : ${ADMIN_PASSWORD}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('✅ Split-Brain de identidad RESUELTO.');
}

main()
  .catch((err) => {
    console.error('❌ Error fatal en el aprovisionador:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
