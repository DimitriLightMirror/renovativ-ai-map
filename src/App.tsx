import { useState } from 'react';
import NhsWorkspace from './components/NhsWorkspace';
import LegacyMapApp from './LegacyMapApp';
import './styles/nhs.css';

export default function App() {
  const [workspace, setWorkspace] = useState<'nhs' | 'explorer'>('nhs');
  return workspace === 'nhs' ? (
    <NhsWorkspace onOpenExplorer={() => setWorkspace('explorer')} />
  ) : (
    <LegacyMapApp onOpenNhs={() => setWorkspace('nhs')} />
  );
}
