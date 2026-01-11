import { Tabs } from 'expo-router';
import { Ionicons, Octicons } from '@expo/vector-icons';
import { HapticTab } from '@/components/haptic-tab';
import { Platform } from 'react-native';
import IconWithIndicator from '@/components/IconWithIndicator';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarActiveTintColor: '#292D32',
        tabBarInactiveTintColor: '#CBCBCB',
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 0,
          elevation: 5,
          paddingTop: Platform.OS === 'android' ? 7 : 14,
          marginBottom: Platform.OS === 'ios' ? 25 : 0,
          marginHorizontal: Platform.OS === 'ios' ? 24 : 0,
          borderRadius: Platform.OS === 'ios' ? 80 : 0,
          // height: Platform.OS === 'ios' ? 70 : 70,
        },
        tabBarLabelStyle: {
          fontSize: 12,
        },
      }}
    >
      <Tabs.Screen
        name='index'
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <IconWithIndicator
              focused={focused}
              color={color}
              icon={
                <Octicons
                  name={focused ? 'home-fill' : 'home'}
                  size={Platform.OS === 'ios' ? 26 : 24}
                  color={color}
                />
              }
            />
          ),
        }}
      />

      <Tabs.Screen
        name='chat'
        options={{
          title: 'Chats',
          tabBarIcon: ({ color, focused }) => (
            <IconWithIndicator
              focused={focused}
              color={color}
              icon={
                <Ionicons
                  name={focused ? 'chatbubble-sharp' : 'chatbubble-outline'}
                  size={Platform.OS === 'ios' ? 26 : 24}
                  color={color}
                />
              }
            />
          ),
        }}
      />
    </Tabs>
  );
}
