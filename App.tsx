import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DEFAULT_FORM, type GameSettings, type SettingsForm } from './src/constants/game';
import GameScreen from './src/screens/game-screen';
import MenuScreen from './src/screens/menu-screen';

type ActiveGame = { settings: GameSettings; round: number };

export default function App() {
  const [form, setForm] = useState<SettingsForm>(DEFAULT_FORM);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [game, setGame] = useState<ActiveGame | null>(null);

  const exitToMenu = useCallback(() => setGame(null), []);
  // Changing the key remounts the game screen, which also re-rolls a random goal.
  const playAgain = useCallback(() => setGame((g) => g && { ...g, round: g.round + 1 }), []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" hidden={game !== null} />
      {game ? (
        <GameScreen
          key={game.round}
          settings={game.settings}
          photoUri={photoUri}
          onPlayAgain={playAgain}
          onExit={exitToMenu}
        />
      ) : (
        <MenuScreen
          form={form}
          onChangeForm={setForm}
          photoUri={photoUri}
          onChangePhoto={setPhotoUri}
          onStart={(settings) => setGame({ settings, round: 0 })}
        />
      )}
    </SafeAreaProvider>
  );
}
