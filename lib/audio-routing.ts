import { Platform } from "react-native";
import { requireNativeModule } from "expo-modules-core";

type NativeAudioRouting = {
  enableSpeakerRouting(): Promise<AudioRoutingResult>;
  disableSpeakerRouting(): Promise<AudioRoutingResult>;
  getStatus(): Promise<AudioRoutingStatus>;
};

export type AudioRoutingResult = {
  ok: boolean;
  message: string;
  apiLevel: number;
  currentDevice: string | null;
};

export type AudioRoutingStatus = {
  supported: boolean;
  apiLevel: number;
  bluetoothConnected: boolean;
  currentDevice: string | null;
  availableDevices: string[];
  message: string;
};

let nativeModule: NativeAudioRouting | null = null;

function getNativeModule(): NativeAudioRouting | null {
  if (Platform.OS !== "android") return null;
  if (nativeModule) return nativeModule;
  try {
    nativeModule = requireNativeModule<NativeAudioRouting>("SonidoAudioRouting");
    return nativeModule;
  } catch {
    return null;
  }
}

export async function enableSpeakerRouting(): Promise<AudioRoutingResult> {
  const module = getNativeModule();
  if (!module) {
    return {
      ok: false,
      message: "El módulo nativo de audio no está disponible en esta plataforma.",
      apiLevel: 0,
      currentDevice: null,
    };
  }
  try {
    return await module.enableSpeakerRouting();
  } catch {
    return {
      ok: false,
      message: "Android no permitió cambiar la salida de comunicación.",
      apiLevel: 0,
      currentDevice: null,
    };
  }
}

export async function disableSpeakerRouting(): Promise<AudioRoutingResult> {
  const module = getNativeModule();
  if (!module) {
    return {
      ok: false,
      message: "El módulo nativo de audio no está disponible en esta plataforma.",
      apiLevel: 0,
      currentDevice: null,
    };
  }
  try {
    return await module.disableSpeakerRouting();
  } catch {
    return {
      ok: false,
      message: "Android no permitió restablecer la salida de comunicación.",
      apiLevel: 0,
      currentDevice: null,
    };
  }
}

export async function getAudioRoutingStatus(): Promise<AudioRoutingStatus | null> {
  const module = getNativeModule();
  if (!module) return null;
  try {
    return await module.getStatus();
  } catch {
    return null;
  }
}
