import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import * as NavigationBar from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: 'transparent',
  },
};

export default function RootLayout() {
  useEffect(() => {
    NavigationBar.setVisibilityAsync?.('hidden');
    NavigationBar.setBackgroundColorAsync('transparent');
    NavigationBar.setBehaviorAsync?.('overlay-swipe');
    NavigationBar.setButtonStyleAsync('dark');
  }, []);

  return (
    <ThemeProvider value={theme}>
      <LinearGradient
        colors={['#E2FCE6', '#F6FEF7', '#FAFAFA', '#F7F7F7']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.root}
      >
        <View style={styles.root}>
          <Stack
            initialRouteName='index'
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: 'transparent' },
            }}
          >
            <Stack.Screen name='index' options={{ headerShown: false }} />
            <Stack.Screen name='(tabs)' options={{ headerShown: false }} />
          </Stack>
          <StatusBar style='auto' />
        </View>
      </LinearGradient>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
