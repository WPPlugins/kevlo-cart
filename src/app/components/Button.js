import classnames from 'classnames';

/**
 * Wix-style pill button.
 *
 * @param {Object} props
 * @param {'primary'|'secondary'|'ghost'|'danger'|'link'} props.variant
 * @param {'sm'|'md'|'lg'} props.size
 * @param {boolean} props.busy Shows a spinner and disables the button.
 * @param {string}  props.href Render as a link.
 * @param {JSX.Element} props.icon Leading icon.
 */
export function Button( { variant = 'secondary', size = 'md', busy = false, disabled = false, href, icon, className, children, type = 'button', ...rest } ) {
	const classes = classnames( 'kevlo-button', `is-${ variant }`, `is-${ size }`, { 'is-busy': busy }, className );
	const content = (
		<>
			{ busy ? <span className="kevlo-button__spinner" aria-hidden="true" /> : icon }
			{ children && <span>{ children }</span> }
		</>
	);

	if ( href && ! disabled ) {
		return (
			<a className={ classes } href={ href } { ...rest }>
				{ content }
			</a>
		);
	}

	return (
		// eslint-disable-next-line react/button-has-type
		<button type={ type } className={ classes } disabled={ disabled || busy } { ...rest }>
			{ content }
		</button>
	);
}

/** Round icon-only button. Always pass a `label` for screen readers. */
export function IconButton( { label, icon, className, ...rest } ) {
	return (
		<button type="button" className={ classnames( 'kevlo-icon-button', className ) } aria-label={ label } title={ label } { ...rest }>
			{ icon }
		</button>
	);
}
