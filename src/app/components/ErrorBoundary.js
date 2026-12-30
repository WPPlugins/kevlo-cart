import { Component } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { Callout } from './Layout';

/** Keeps one broken screen from blanking the whole app. */
export class ErrorBoundary extends Component {
	constructor( props ) {
		super( props );
		this.state = { error: null };
	}

	static getDerivedStateFromError( error ) {
		return { error };
	}

	componentDidCatch( error, info ) {
		// eslint-disable-next-line no-console
		console.error( '[Kevlo]', error, info );
	}

	render() {
		if ( this.state.error ) {
			return (
				<div className="kevlo-page">
					<Callout tone="error" title={ __( 'Something went wrong on this screen.', 'kevlo' ) }>
						{ String( this.state.error.message || this.state.error ) }
					</Callout>
				</div>
			);
		}

		return this.props.children;
	}
}
