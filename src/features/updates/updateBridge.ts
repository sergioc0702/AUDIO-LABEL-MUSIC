import { NativeModules } from 'react-native';

export type UpdateResult = {
  status:
    | 'available'
    | 'ready'
    | 'up_to_date'
    | 'no_release'
    | 'throttled'
    | 'migration_required'
    | 'disabled';
  version?: string;
  code?: number;
  bytes?: number;
};

export type UpdateInfo = {
  enabled: boolean;
  official: boolean;
  automatic: boolean;
  installedVersion: string;
  installedCode: number;
  ready?: UpdateResult;
};

export type InstallResult = 'permission_required' | 'installer_opened';

export interface UpdatesBridge {
  getStatus(): Promise<UpdateInfo>;
  setAutomatic(enabled: boolean): Promise<boolean>;
  checkForUpdate(force: boolean): Promise<UpdateResult>;
  downloadUpdate(): Promise<UpdateResult>;
  cancelDownload(): void;
  installUpdate(): Promise<InstallResult>;
}

export const nativeUpdates = (NativeModules.AppUpdates ??
  null) as UpdatesBridge | null;
