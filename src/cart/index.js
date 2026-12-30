/**
 * Kevlo Cart admin app (Kevlo's admin components, kevlo-cart/v1 API).
 */
import { createRoot, Suspense, lazy } from '@wordpress/element';
import { applyFilters } from '@wordpress/hooks';
import { __ } from '@wordpress/i18n';

import { NoticeProvider } from '../app/components/Notices';
import { Spinner } from '../app/components/Spinner';
import { ErrorBoundary } from '../app/components/ErrorBoundary';
import '../app/styles/main.scss';
import '../app/pages/forms/forms.scss';
import './cart.scss';

const sections = {
	settings: lazy( () => import( './pages/Settings' ) ),
	more: lazy( () => import( '../app/pages/more' ) ),
	'kevlo-overview': lazy( () => import( '../app/pages/overview' ) ),
};

function App( { section } ) {
	// Kevlo Cart Pro adds its License screen through this filter.
	const all = applyFilters( 'kevloCart.sections', sections );
	const Section = all[ section ] || all.settings;

	return (
		<NoticeProvider>
			<div className="kevlo-app-shell">
				<ErrorBoundary>
					<Suspense fallback={ <Spinner label={ __( 'Loading…', 'kevlo' ) } block /> }>
						<Section />
					</Suspense>
				</ErrorBoundary>
			</div>
		</NoticeProvider>
	);
}

const mount = document.getElementById( 'kevlo-root' );

if ( mount ) {
	createRoot( mount ).render( <App section={ mount.dataset.route || 'settings' } /> );
}
