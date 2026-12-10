import { Text, View, StyleSheet } from 'react-native';

export default function YouScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>You screen</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fbfbfb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: '#fff',
  },
});