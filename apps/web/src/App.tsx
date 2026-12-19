import { Route, Routes } from 'react-router-dom';
import { ErpWorkspace } from './components/erp/erp-workspace';

export default function App() {
  return (
    <Routes>
      <Route path="/*" element={<ErpWorkspace />} />
    </Routes>
  );
}
