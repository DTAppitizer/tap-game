import { Alert, Platform } from 'react-native';

// Alert.alert does nothing in the browser, so the web version uses window.alert.
export function showMessage(title: string, message: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n\n${message}`);
  else Alert.alert(title, message);
}
