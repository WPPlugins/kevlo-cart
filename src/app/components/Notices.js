import { createContext, useCallback, useContext, useState } from '@wordpress/element';

import { Icon } from './Icon';

const NoticeContext = createContext( { notify: () => {} } );

/**
 * Toast notifications.
 *
 *   const { notify } = useNotices();
 *   notify( 'Automation activated' );
 *   notify( error.message, 'error' );
 */
export function NoticeProvider( { children } ) {
	const [ notices, setNotices ] = useState( [] );

	const dismiss = useCallback( ( id ) => setNotices( ( list ) => list.filter( ( notice ) => notice.id !== id ) ), [] );

	const notify = useCallback(
		( message, tone = 'success', { timeout = 4000 } = {} ) => {
			const id = Date.now() + Math.random();
			setNotices( ( list ) => [ ...list, { id, message, tone } ] );
			if ( timeout ) {
				setTimeout( () => dismiss( id ), tone === 'error' ? timeout * 2 : timeout );
			}
			return id;
		},
		[ dismiss ]
	);

	return (
		<NoticeContext.Provider value={ { notify, dismiss } }>
			{ children }
			<div className="kevlo-toasts" aria-live="polite">
				{ notices.map( ( notice ) => (
					<div key={ notice.id } className={ `kevlo-toast is-${ notice.tone }` }>
						<Icon name={ notice.tone === 'error' ? 'alert' : 'check' } size={ 16 } />
						<span>{ notice.message }</span>
						<button type="button" onClick={ () => dismiss( notice.id ) } aria-label="Dismiss">
							<Icon name="close" size={ 14 } />
						</button>
					</div>
				) ) }
			</div>
		</NoticeContext.Provider>
	);
}

export function useNotices() {
	return useContext( NoticeContext );
}
