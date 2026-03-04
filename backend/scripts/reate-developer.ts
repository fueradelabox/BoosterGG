// backend/scripts/create-developer.ts
import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
    const email = 'felipe@boosterchile.com';
    const plainPassword = 'BoosterDeveloper2026!'; // Contraseña temporal de alta seguridad

    console.log(`🔍 Iniciando inyección para el usuario: ${email}...`);

    // Encriptamos la contraseña para cumplir con los estándares TRL-10
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(plainPassword, salt);

    // Usamos upsert: Si no existe lo crea, si existe lo actualiza al máximo privilegio
    const developer = await prisma.user.upsert({
        where: { email },
        update: {
            password: hashedPassword,
            role: 'DEVELOPER', // Asegúrate de que este rol exista en tu prisma/schema.prisma (o usa SUPER_ADMIN)
        },
        create: {
            email,
            name: 'Felipe Vicencio',
            password: hashedPassword,
            role: 'DEVELOPER',
        },
    });

    console.log('✅ ¡Llave Maestra forjada con éxito!');
    console.log(`👤 Nombre: ${developer.name}`);
    console.log(`📧 Correo: ${developer.email}`);
    console.log(`🛡️ Rol Asignado: ${developer.role}`);
    console.log(`🔑 Contraseña: ${plainPassword}`);
    console.log('----------------------------------------------------');
    console.log('⚠️ IMPORTANTE: Recuerda cambiar esta contraseña desde tu perfil en cuanto inicies sesión.');
}

main()
    .catch((e) => {
        console.error('❌ Error inyectando el usuario Developer:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });