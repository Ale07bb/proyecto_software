import { Link } from 'react-router-dom';
import { useIdioma } from '@/i18n/IdiomaProvider';

export function NoEncontradaPage() {
  const { t } = useIdioma();
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">{t('error.noEncontrada')}</h1>
      <Link to="/" className="text-cobalt underline">{t('error.volver')}</Link>
    </div>
  );
}
