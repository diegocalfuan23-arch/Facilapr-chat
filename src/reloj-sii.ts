import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

/**
 * Reloj de las boletas electrónicas: cada 15 minutos le pide a Facilapr que reintente los envíos al SII y recoja
 * sus respuestas (el SII exige cada boleta en máximo una hora). Vive aquí porque este servidor está siempre
 * encendido; el horario programado de GitHub Actions corría muy de vez en cuando.
 *
 * Sin `SII_RELOJ_SECRET` (el mismo de Vercel) no hace nada.
 */
const CADA_MS = 15 * 60 * 1000;
const URL = process.env.SII_RELOJ_URL ?? 'https://facilapr.cl/api/cron/sii';

/** De noche no se aprueban lecturas y la base descansa. */
function enHorario(): boolean {
  const hora = Number(
    new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', hour: 'numeric', hourCycle: 'h23' }).format(new Date()),
  );
  return hora >= 8;
}

@Injectable()
export class RelojSii implements OnModuleInit, OnModuleDestroy {
  private temporizador?: ReturnType<typeof setInterval>;
  private corriendo = false;

  onModuleInit() {
    const secreto = process.env.SII_RELOJ_SECRET;
    if (!secreto) {
      console.log('Reloj SII apagado: falta SII_RELOJ_SECRET.');
      return;
    }
    this.temporizador = setInterval(() => void this.revisar(secreto), CADA_MS);
    console.log('Reloj SII encendido: cada 15 minutos, de 08:00 a 24:00.');
  }

  onModuleDestroy() {
    if (this.temporizador) clearInterval(this.temporizador);
  }

  private async revisar(secreto: string) {
    if (this.corriendo || !enHorario()) return;
    this.corriendo = true;
    try {
      const r = await fetch(URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${secreto}` },
        signal: AbortSignal.timeout(320_000),
      });
      // Solo el código: la respuesta puede traer datos de los comités.
      if (!r.ok) console.error(`Reloj SII: Facilapr respondió ${r.status}.`);
    } catch (e) {
      console.error('Reloj SII: no se pudo llamar a Facilapr.', e instanceof Error ? e.message : e);
    } finally {
      this.corriendo = false;
    }
  }
}
