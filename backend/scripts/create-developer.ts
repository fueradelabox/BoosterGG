import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
    const email = 'felipe@boosterchile.com';
    const plainPassword = 'BoosterDeveloper2026!';

    console.log(`🔍 Iniciando inyección para el usuario: ${email}...`);

    // Encriptamos la contraseña con bcrypt (TRL-10 Security)
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(plainPassword, salt);

    // Inyección exacta a tu Schema
    const developer = await prisma.user.upsert({
        where: { email },
        update: {
            passwordHash: hashedPassword,
            role: 'Admin',    // <-- Empata con tu enum Role
            status: 'ACTIVE', // <-- Empata con tu enum UserStatus
        },
        create: {
            email: email,
            username: 'felipe_admin',
            name: 'Felipe Vicencio',
            passwordHash: hashedPassword,
            companyName: 'Booster 2.0 HQ',
            role: 'Admin',    // <-- Empata con tu enum Role
            preferences: {},
            status: 'ACTIVE', // <-- Empata con tu enum UserStatus
        },
    });

    console.log('✅ ¡Llave Maestra forjada con éxito!');
    console.log(`👤 Usuario: ${developer.username}`);
    console.log(`📧 Correo: ${developer.email}`);
    console.log(`🏢 Empresa: ${developer.companyName}`);
    console.log(`🛡️ Rol Asignado: ${developer.role}`);
    console.log(`🔑 Contraseña temporal: ${plainPassword}`);
    console.log('----------------------------------------------------');
}

main()
    .catch((e) => {
        console.error('❌ Error inyectando el usuario Admin:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });