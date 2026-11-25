import { NextRequest, NextResponse } from 'next/server';
import { completeWorkoutAction } from '@/app/actions/workouts';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (!body.sessionId || !body.actualDurationMin || !body.rpeScore) {
      return NextResponse.json(
        { error: 'Faltan parámetros obligatorios (sessionId, actualDurationMin, rpeScore)' },
        { status: 400 }
      );
    }

    const result = await completeWorkoutAction(body);
    return NextResponse.json(result, { status: 200 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Error interno del servidor' }, { status: 500 });
  }
}
