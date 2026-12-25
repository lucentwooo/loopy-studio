// App routes. Each page lives in src/pages/<Name>.tsx.
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';

const P = {
  Chat: lazy(() => import('./pages/Chat')),
  Products: lazy(() => import('./pages/Products')),
  BrandResearch: lazy(() => import('./pages/BrandResearch')),
  ProductDetail: lazy(() => import('./pages/ProductDetail')),
  ProductReviews: lazy(() => import('./pages/ProductReviews')),
  Connectors: lazy(() => import('./pages/Connectors')),
  Schedule: lazy(() => import('./pages/Schedule')),
  Snippets: lazy(() => import('./pages/Snippets')),
  Skills: lazy(() => import('./pages/Skills')),
  Build: lazy(() => import('./pages/Build')),
  PageEditor: lazy(() => import('./pages/PageEditor')),
  Images: lazy(() => import('./pages/Images')),
  Videos: lazy(() => import('./pages/Videos')),
  VideoEdit: lazy(() => import('./pages/VideoEdit')),
  Director: lazy(() => import('./pages/Director')),
  Launch: lazy(() => import('./pages/Launch')),
  Strategist: lazy(() => import('./pages/Strategist')),
  Project: lazy(() => import('./pages/Project')),
  Settings: lazy(() => import('./pages/Settings')),
};

const Fallback = () => <div className="h-full flex items-center justify-center text-mute"><Spinner className="h-5 w-5" /></div>;

export default function App() {
  return (
    <Suspense fallback={<Fallback />}>
      <Routes>
        <Route path="/settings/:section?" element={<P.Settings />} />
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/chat" replace />} />
          <Route path="/chat" element={<P.Chat />} />
          <Route path="/chat/:chatId" element={<P.Chat />} />
          <Route path="/products" element={<P.Products />} />
          <Route path="/research" element={<P.BrandResearch />} />
          <Route path="/products/:id" element={<P.ProductDetail />} />
          <Route path="/products/:id/reviews" element={<P.ProductReviews />} />
          <Route path="/connectors" element={<P.Connectors />} />
          <Route path="/schedule" element={<P.Schedule />} />
          <Route path="/snippets" element={<P.Snippets />} />
          <Route path="/skills" element={<P.Skills />} />
          <Route path="/pages" element={<P.Build />} />
          <Route path="/pages/:pageId" element={<P.PageEditor />} />
          <Route path="/images" element={<P.Images />} />
          <Route path="/videos" element={<P.Videos />} />
          <Route path="/videos/:id/edit" element={<P.VideoEdit />} />
          <Route path="/director" element={<P.Director />} />
          <Route path="/launch" element={<P.Launch />} />
          <Route path="/insights" element={<P.Strategist />} />
          <Route path="/projects/:id" element={<P.Project />} />
          <Route path="*" element={<Navigate to="/chat" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
