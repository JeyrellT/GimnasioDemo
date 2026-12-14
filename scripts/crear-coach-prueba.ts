/**
 * CLI runner — coach de prueba con rutina real de 4 días (+ clientas de prueba)
 *
 * Uso (en el contenedor de Railway o local con DATABASE_URL apuntando a la base):
 *   PRUEBA_COACH_PASSWORD="…" pnpm exec tsx scripts/crear-coach-prueba.ts            # dry-run
 *   PRUEBA_COACH_PASSWORD="…" pnpm exec tsx scripts/crear-coach-prueba.ts --apply
 *
 * Para sumar una clienta y asignarle la rutina:
 *   PRUEBA_CLIENTE_EMAIL="ella@correo.com" PRUEBA_CLIENTE_NOMBRE="Nombre Apellido" \
 *   PRUEBA_CLIENTE_PASSWORD="temporal" pnpm exec tsx scripts/crear-coach-prueba.ts --apply
 *   (PRUEBA_COACH_PASSWORD es opcional si el coach ya existe.)
 *
 * Por qué existe: la base nueva arranca vacía (sin coaches ni rutinas) y las
 * personas que prueban la app como clientas necesitan un coach que les asigne
 * algo que entrenar. El coach es ficticio, con suscripción ACTIVA por un año
 * para que nunca aparezca el muro de renovación.
 *
 * La clienta:
 *   - entra con una contraseña temporal y la app la obliga a cambiarla en el
 *     primer ingreso (mustChangePassword = true);
 *   - queda con la PAR-Q pendiente: la llena ella dentro de la app, como una
 *     clienta real.
 *
 * Idempotente: si el coach o la clienta ya existen, se actualizan; la rutina
 * del coach se rehace y se reasigna. Las contraseñas se leen SOLO del entorno.
 */

import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/crypto/passwords";
import { buildRoutineSnapshot } from "../src/lib/routines/snapshot";

const prisma = new PrismaClient();
const APPLY = process.argv.includes("--apply");

const COACH = {
	email: "coach.prueba@ejemplo.cr",
	name: "Coach de Prueba",
	tradeName: "Blackline Coach Prueba",
	specialty: "Fuerza e hipertrofia",
	bio: "Cuenta ficticia para que las personas de prueba tengan un coach asignado.",
};

const RUTINA = {
	name: "Fuerza 4 días — Torso / Pierna",
	description:
		"Rutina de prueba: dos días de torso (empuje y jalón) y dos de pierna. " +
		"8 semanas, progresión de carga cuando todas las series lleguen al tope del rango.",
	goal: "HYPERTROPHY",
	audience: "UNISEX" as const,
	durationWeeks: 8,
};

type Ej = {
	slug: string;
	sets: number;
	min: number;
	max: number;
	rpe: number | null;
	rest: number;
	notes?: string;
};

const DIAS: Array<{ name: string; description: string; ejercicios: Ej[] }> = [
	{
		name: "Torso — Empuje",
		description: "Pecho, hombro y tríceps.",
		ejercicios: [
			{
				slug: "barbell-bench-press",
				sets: 4,
				min: 6,
				max: 8,
				rpe: 8,
				rest: 150,
			},
			{
				slug: "incline-barbell-bench-press",
				sets: 3,
				min: 8,
				max: 10,
				rpe: 8,
				rest: 120,
			},
			{ slug: "overhead-press", sets: 3, min: 6, max: 8, rpe: 8, rest: 120 },
			{
				slug: "dumbbell-lateral-raise",
				sets: 3,
				min: 12,
				max: 15,
				rpe: 9,
				rest: 60,
			},
			{
				slug: "cable-tricep-pushdown",
				sets: 3,
				min: 10,
				max: 12,
				rpe: 9,
				rest: 60,
			},
			{
				slug: "dips",
				sets: 2,
				min: 8,
				max: 12,
				rpe: 8,
				rest: 90,
				notes: "Si no salen 8, hacelas asistidas.",
			},
		],
	},
	{
		name: "Pierna — Cuádriceps",
		description: "Sentadilla como básico, luego volumen de cuádriceps.",
		ejercicios: [
			{
				slug: "barbell-back-squat",
				sets: 4,
				min: 6,
				max: 8,
				rpe: 8,
				rest: 180,
			},
			{
				slug: "romanian-deadlift",
				sets: 3,
				min: 8,
				max: 10,
				rpe: 8,
				rest: 120,
			},
			{ slug: "leg-press", sets: 3, min: 10, max: 12, rpe: 8, rest: 120 },
			{
				slug: "barbell-lunge",
				sets: 3,
				min: 8,
				max: 10,
				rpe: 8,
				rest: 90,
				notes: "Repeticiones por pierna.",
			},
			{ slug: "leg-extension", sets: 3, min: 12, max: 15, rpe: 9, rest: 60 },
		],
	},
	{
		name: "Torso — Jalón",
		description: "Espalda, deltoides posterior y bíceps.",
		ejercicios: [
			{
				slug: "pull-up",
				sets: 4,
				min: 6,
				max: 10,
				rpe: 8,
				rest: 150,
				notes: "Con banda o asistida si hace falta.",
			},
			{
				slug: "barbell-bent-over-row",
				sets: 3,
				min: 8,
				max: 10,
				rpe: 8,
				rest: 120,
			},
			{ slug: "seated-cable-row", sets: 3, min: 10, max: 12, rpe: 8, rest: 90 },
			{
				slug: "cable-rear-delt-fly",
				sets: 3,
				min: 12,
				max: 15,
				rpe: 9,
				rest: 60,
			},
			{ slug: "barbell-curl", sets: 3, min: 8, max: 12, rpe: 9, rest: 60 },
			{ slug: "hammer-curl", sets: 2, min: 10, max: 12, rpe: 9, rest: 60 },
		],
	},
	{
		name: "Pierna — Cadena posterior y core",
		description: "Peso muerto, isquios y abdomen.",
		ejercicios: [
			{
				slug: "conventional-deadlift",
				sets: 3,
				min: 4,
				max: 6,
				rpe: 8,
				rest: 180,
			},
			{ slug: "front-squat", sets: 3, min: 8, max: 10, rpe: 8, rest: 120 },
			{ slug: "lying-leg-curl", sets: 3, min: 10, max: 12, rpe: 9, rest: 60 },
			{ slug: "ab-wheel-rollout", sets: 3, min: 8, max: 12, rpe: 8, rest: 60 },
			{
				slug: "hanging-leg-raise",
				sets: 3,
				min: 10,
				max: 15,
				rpe: 8,
				rest: 60,
			},
		],
	},
];

function leerClienta() {
	const email = process.env.PRUEBA_CLIENTE_EMAIL?.trim().toLowerCase();
	if (!email) return null;
	const name = process.env.PRUEBA_CLIENTE_NOMBRE?.trim();
	const password = process.env.PRUEBA_CLIENTE_PASSWORD;
	if (!name) throw new Error("Falta PRUEBA_CLIENTE_NOMBRE.");
	if (!password || password.length < 10) {
		throw new Error(
			"PRUEBA_CLIENTE_PASSWORD debe tener al menos 10 caracteres.",
		);
	}
	return { email, name, password };
}

async function main(): Promise<void> {
	console.log(`\n=== Coach de prueba ${APPLY ? "(APPLY)" : "(DRY-RUN)"} ===\n`);

	const slugs = DIAS.flatMap((d) => d.ejercicios.map((e) => e.slug));
	const catalogo = await prisma.exercise.findMany({
		where: { slug: { in: slugs }, deletedAt: null },
		select: {
			id: true,
			slug: true,
			nameEs: true,
			nameEn: true,
			mediaUrl: true,
			gifUrl: true,
			thumbnailUrl: true,
		},
	});
	const porSlug = new Map(catalogo.map((e) => [e.slug, e]));
	const faltan = slugs.filter((s) => !porSlug.has(s));
	if (faltan.length > 0)
		throw new Error(`Ejercicios que no existen: ${faltan.join(", ")}`);
	const sinVideo = catalogo.filter((e) => !e.mediaUrl).map((e) => e.slug);

	const clienta = leerClienta();
	const existeCoach = await prisma.user.findUnique({
		where: { email: COACH.email },
		select: { id: true },
	});
	const coachPassword = process.env.PRUEBA_COACH_PASSWORD;
	if (!existeCoach && (!coachPassword || coachPassword.length < 10)) {
		throw new Error(
			"El coach no existe: PRUEBA_COACH_PASSWORD (≥10 caracteres) es obligatoria.",
		);
	}

	console.log(
		`COACH    ${COACH.name} <${COACH.email}> ${existeCoach ? "(ya existe)" : "(nuevo)"}`,
	);
	console.log(
		`RUTINA   ${RUTINA.name} — ${DIAS.length} días, ${slugs.length} ejercicios`,
	);
	for (const d of DIAS)
		console.log(`         · ${d.name}: ${d.ejercicios.length} ejercicios`);
	console.log(
		`VIDEOS   ${slugs.length - sinVideo.length}/${slugs.length} con video${sinVideo.length ? ` (sin: ${sinVideo.join(", ")})` : ""}`,
	);
	console.log(
		`CLIENTA  ${clienta ? `${clienta.name} <${clienta.email}>` : "— (no se pidió)"}`,
	);

	if (!APPLY) {
		console.log("\nDRY-RUN: no se escribió nada. Re-corré con --apply.\n");
		return;
	}

	const ahora = new Date();
	const enUnAnio = new Date(ahora.getTime() + 365 * 86_400_000);

	// ── Coach ────────────────────────────────────────────────────────────────
	const coachHash = coachPassword
		? await hashPassword(coachPassword)
		: undefined;
	const coach = await prisma.user.upsert({
		where: { email: COACH.email },
		create: {
			email: COACH.email,
			name: COACH.name,
			passwordHash: coachHash,
			role: "TRAINER",
			emailVerified: ahora,
			mustChangePassword: false,
		},
		update: {
			name: COACH.name,
			deletedAt: null,
			...(coachHash ? { passwordHash: coachHash } : {}),
		},
		select: { id: true },
	});
	await prisma.trainerProfile.upsert({
		where: { userId: coach.id },
		create: {
			userId: coach.id,
			tradeName: COACH.tradeName,
			specialty: COACH.specialty,
			bio: COACH.bio,
		},
		update: { tradeName: COACH.tradeName },
	});
	await prisma.trainerSubscription.upsert({
		where: { trainerUserId: coach.id },
		create: {
			trainerUserId: coach.id,
			planTier: "COACH",
			status: "ACTIVE",
			currentPeriodStart: ahora,
			currentPeriodEnd: enUnAnio,
			trialEndsAt: null,
		},
		update: { status: "ACTIVE", currentPeriodEnd: enUnAnio, trialEndsAt: null },
	});

	// ── Rutina (se rehace entera) ────────────────────────────────────────────
	const rutina = await prisma.$transaction(
		async (tx) => {
			const previa = await tx.routineTemplate.findFirst({
				where: { trainerId: coach.id, name: RUTINA.name, deletedAt: null },
				select: { id: true },
			});
			if (previa) {
				await tx.assignedRoutine.deleteMany({
					where: { routineTemplateId: previa.id },
				});
				await tx.routineDay.deleteMany({ where: { routineId: previa.id } });
				await tx.routineTemplate.delete({ where: { id: previa.id } });
			}
			const nueva = await tx.routineTemplate.create({
				data: {
					trainerId: coach.id,
					name: RUTINA.name,
					description: RUTINA.description,
					goal: RUTINA.goal,
					audience: RUTINA.audience,
					splitDays: DIAS.length,
					durationWeeks: RUTINA.durationWeeks,
				},
				select: { id: true },
			});
			for (const [i, d] of DIAS.entries()) {
				const dia = await tx.routineDay.create({
					data: {
						routineId: nueva.id,
						dayIndex: i,
						name: d.name,
						description: d.description,
					},
					select: { id: true },
				});
				await tx.routineExercise.createMany({
					data: d.ejercicios.map((e, orden) => ({
						routineDayId: dia.id,
						exerciseId: porSlug.get(e.slug)?.id ?? "",
						order: orden,
						targetSets: e.sets,
						targetRepsMin: e.min,
						targetRepsMax: e.max,
						targetRpe: e.rpe,
						restSeconds: e.rest,
						notes: e.notes ?? null,
					})),
				});
			}
			return nueva;
		},
		{ timeout: 30_000, maxWait: 15_000 },
	);
	console.log(`\nok  coach ${coach.id}`);
	console.log(`ok  rutina ${rutina.id}`);

	// ── Clienta (opcional) ───────────────────────────────────────────────────
	if (clienta) {
		const ocupado = await prisma.user.findUnique({
			where: { email: clienta.email },
			select: { role: true },
		});
		if (ocupado && ocupado.role !== "CLIENT") {
			throw new Error(
				`${clienta.email} ya existe con rol ${ocupado.role}; no se toca.`,
			);
		}
		const passwordHash = await hashPassword(clienta.password);
		const user = await prisma.user.upsert({
			where: { email: clienta.email },
			create: {
				email: clienta.email,
				name: clienta.name,
				passwordHash,
				role: "CLIENT",
				emailVerified: ahora,
				mustChangePassword: true,
			},
			update: {
				name: clienta.name,
				passwordHash,
				mustChangePassword: true,
				deletedAt: null,
			},
			select: { id: true },
		});
		await prisma.clientProfile.upsert({
			where: { userId: user.id },
			create: { userId: user.id },
			update: {},
		});
		await prisma.trainerClient.upsert({
			where: { trainerId_clientId: { trainerId: coach.id, clientId: user.id } },
			create: { trainerId: coach.id, clientId: user.id, status: "ACTIVE" },
			update: { status: "ACTIVE", endedAt: null },
		});

		const completa = await prisma.routineTemplate.findUniqueOrThrow({
			where: { id: rutina.id },
			include: {
				days: {
					where: { deletedAt: null },
					orderBy: { dayIndex: "asc" },
					include: {
						exercises: {
							where: { deletedAt: null },
							orderBy: { order: "asc" },
							include: { exercise: true },
						},
					},
				},
			},
		});
		// Mismo constructor de snapshot que usa la app al asignar desde la UI.
		const snapshot = buildRoutineSnapshot(completa as never, ahora);
		await prisma.assignedRoutine.updateMany({
			where: { clientUserId: user.id, status: "ACTIVE" },
			data: { status: "COMPLETED", endsOn: ahora },
		});
		await prisma.assignedRoutine.create({
			data: {
				clientUserId: user.id,
				routineTemplateId: rutina.id,
				status: "ACTIVE",
				startsOn: ahora,
				snapshotJson: snapshot as never,
			},
		});
		console.log(`ok  clienta ${user.id} con la rutina asignada`);
	}

	console.log("\nListo.\n");
}

main()
	.catch((e) => {
		console.error("\nERROR:", e instanceof Error ? e.message : e);
		process.exitCode = 1;
	})
	.finally(() => prisma.$disconnect());
