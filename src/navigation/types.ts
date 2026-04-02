import type { NavigatorScreenParams } from '@react-navigation/native';

export type EditorStackParamList = {
  ImportProject: undefined;
  MediaPicker: undefined;
  ChatEditor: { projectId?: string } | undefined;
  Timeline: { projectId?: string } | undefined;
  Export: { outputUri?: string } | undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Editor: NavigatorScreenParams<EditorStackParamList> | undefined;
  Projects: undefined;
};
