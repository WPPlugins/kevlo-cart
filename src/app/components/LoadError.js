/**
 * Friendly error callout for a failed load, with a retry button.
 *
 *   { error && <LoadError error={ error } onRetry={ reload } /> }
 */
import { __ } from '@wordpress/i18n';

import { Button } from './Button';
import { Icon } from './Icon';
import { Callout } from './Layout';

export function LoadError( { error, onRetry, title } ) {
	return (
		<Callout
			tone="error"
			title={ title || __( 'This could not be loaded', 'kevlo' ) }
			action={
				onRetry && (
					<Button size="sm" icon={ <Icon name="refresh" size={ 14 } /> } onClick={ onRetry }>
						{ __( 'Try again', 'kevlo' ) }
					</Button>
				)
			}
		>
			{ error?.message || __( 'Something went wrong. Please try again.', 'kevlo' ) }
		</Callout>
	);
}
