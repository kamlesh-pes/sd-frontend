import './SiteFooter.css'

const contactEmail = 'info@sahastradigital.com'

export function SiteFooter() {
  const year = new Date().getFullYear()

  return (
    <footer id="contact" className="site-footer">
      <div className="site-footer__wrap">
        <div className="site-footer__grid">
          <div>
            <div className="site-footer__brand">
              <img src="/assets/logo.png" alt="Sahastra Digital logo" />
              <span className="site-footer__brand-name">
                Sahastra <span className="site-footer__brand-sub">Digital</span>
              </span>
            </div>
            <p className="site-footer__description">
              Connected devices for a thousand everyday moments. Curated, tested, and shipped fast.
            </p>
          </div>

          <section className="site-footer__column" aria-labelledby="footer-shop">
            <h2 id="footer-shop">Shop</h2>
            <ul className="site-footer__list">
              <li><a href="/#categories">Audio</a></li>
              <li><a href="/#categories">Wearables</a></li>
              <li><a href="/#categories">Smart Home</a></li>
              <li><a href="/#categories">Power &amp; Cables</a></li>
            </ul>
          </section>

          <section className="site-footer__column" aria-labelledby="footer-support">
            <h2 id="footer-support">Support</h2>
            <ul className="site-footer__list">
              <li><a href={`mailto:${contactEmail}`}>Contact us</a></li>
              <li><a href={`mailto:${contactEmail}?subject=Shipping%20and%20returns`}>Shipping &amp; returns</a></li>
              <li><a href={`mailto:${contactEmail}?subject=Warranty`}>Warranty</a></li>
              <li><a href={`mailto:${contactEmail}?subject=Order%20tracking`}>Track order</a></li>
            </ul>
          </section>

          <section className="site-footer__column" aria-labelledby="footer-contact">
            <h2 id="footer-contact">Get in touch</h2>
            <ul className="site-footer__list">
              <li><a href={`mailto:${contactEmail}`}>{contactEmail}</a></li>
              <li><span>Instagram</span></li>
              <li><span>LinkedIn</span></li>
            </ul>
          </section>
        </div>

        <div className="site-footer__bottom">
          <span>© {year} Sahastra Digital. All rights reserved.</span>
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
        </div>
      </div>
    </footer>
  )
}

export default SiteFooter
