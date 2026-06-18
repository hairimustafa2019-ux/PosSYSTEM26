export const ESC_INIT = new Uint8Array([0x1B, 0x40]);
export const ESC_ALIGN_CENTER = new Uint8Array([0x1B, 0x61, 0x01]);
export const ESC_ALIGN_LEFT = new Uint8Array([0x1B, 0x61, 0x00]);
export const ESC_BOLD_ON = new Uint8Array([0x1B, 0x45, 0x01]);
export const ESC_BOLD_OFF = new Uint8Array([0x1B, 0x45, 0x00]);
export const ESC_FEED = new Uint8Array([0x0A, 0x0A, 0x0A]);

export function textToBytes(text: string) {
  const encoder = new TextEncoder();
  return encoder.encode(text + '\n');
}

export type ConnectionCallback = (status: 'connected' | 'disconnected', name?: string) => void;

class PrinterService {
  printerDevice: any | null = null;
  printCharacteristic: any | null = null;
  connectionCallback: ConnectionCallback | null = null;

  async connect(cb: ConnectionCallback) {
    this.connectionCallback = cb;
    try {
      const nav = navigator as any;
      if (!nav.bluetooth) {
        throw new Error("Web Bluetooth API is not supported in this browser.");
      }
      this.printerDevice = await nav.bluetooth.requestDevice({
        filters: [{ services: ['000018f0-0000-1000-8000-00805f9b34fb'] }],
        optionalServices: ['000018f0-0000-1000-8000-00805f9b34fb']
      });
      if (!this.printerDevice) return;
      const server = await this.printerDevice.gatt!.connect();
      const service = await server.getPrimaryService('000018f0-0000-1000-8000-00805f9b34fb');
      this.printCharacteristic = await service.getCharacteristic('00002af1-0000-1000-8000-00805f9b34fb');
      
      cb('connected', this.printerDevice.name);
      
      this.printerDevice.addEventListener('gattserverdisconnected', this.onDisconnected);
    } catch (error: any) { 
      alert("Gagal sambung Bluetooth: " + error.message); 
      cb('disconnected');
    }
  }

  onDisconnected = () => {
    this.printerDevice = null;
    this.printCharacteristic = null;
    if (this.connectionCallback) this.connectionCallback('disconnected');
  }

  async sendData(data: Uint8Array) {
    if (!this.printCharacteristic) return;
    const maxChunk = 100; 
    for (let i = 0; i < data.byteLength; i += maxChunk) {
      const chunk = data.slice(i, i + maxChunk);
      await this.printCharacteristic.writeValue(chunk);
    }
  }

  isConnected() {
    return !!this.printCharacteristic;
  }
}

export const printerService = new PrinterService();
