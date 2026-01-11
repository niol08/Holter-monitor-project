import { View, Animated, StyleSheet, Platform } from 'react-native';
import React, { useRef, useEffect } from 'react';

export default function IconWithIndicator({
  focused,
  icon,
  color,
}: {
  focused: boolean;
  icon: React.ReactNode;
  color: string;
}) {
  const translateY = useRef(new Animated.Value(focused ? 0 : -5)).current;
  const opacity = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: focused ? 0 : -5,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: focused ? 1 : 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  }, [focused]);

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={[
          styles.indicator,
          {
            opacity,
            transform: [{ translateY }],
            backgroundColor: color,
          },
        ]}
      />
      {icon}
    </View>
  );
}

const styles = StyleSheet.create({
  indicator: {
    position: 'absolute',
    top: Platform.OS === 'android' ? -13 : -21,
    width: 10,
    height: 4,
    borderRadius: 2,
  },
});
