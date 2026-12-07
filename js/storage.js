import { initialState, migrateState, validateState } from './model.js';
export const STORAGE_KEY = 'gym-tracker:data';
export class Store {
  constructor(storage) { this.storage = storage; this.lastRaw = undefined; }
  load() {
    this.lastRaw = this.storage.getItem(STORAGE_KEY);
    if (this.lastRaw === null) return initialState();
    try { return migrateState(JSON.parse(this.lastRaw)); }
    catch { throw new Error('No se pudieron leer los datos guardados. Se conservaron sin cambios. Podés descargar una copia para recuperarlos o importar un respaldo válido.'); }
  }
  save(state) {
    validateState(state);
    if (this.lastRaw !== this.storage.getItem(STORAGE_KEY)) throw new Error('Los datos cambiaron en otra pestaña. Exportá lo que tenés abierto y recargá antes de continuar.');
    const raw = JSON.stringify(state);
    try { this.storage.setItem(STORAGE_KEY, raw); }
    catch { throw new Error('No se pudo guardar en este dispositivo. Puede faltar espacio o estar restringido el almacenamiento. Exportá un respaldo antes de cerrar.'); }
    this.lastRaw = raw;
  }
}
