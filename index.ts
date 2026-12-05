import { registerRootComponent } from 'expo';

import { createElement } from 'react';

import App from './App';
import { AppFrame } from './src/ui/AppFrame.tsx';
import { FontGate } from './src/ui/FontGate.tsx';

const Framed = () => createElement(AppFrame, null, createElement(FontGate, null, createElement(App)));

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(Framed);
