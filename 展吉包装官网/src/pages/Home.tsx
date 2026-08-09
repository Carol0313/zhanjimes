import Hero from '../sections/Hero'
import Stats from '../sections/Stats'
import Products from '../sections/Products'
import Craftsmanship from '../sections/Craftsmanship'
import Process from '../sections/Process'
import About from '../sections/About'
import WhyUs from '../sections/WhyUs'
import CasesPreview from '../sections/CasesPreview'
import Testimonials from '../sections/Testimonials'
import CTA from '../sections/CTA'
import Contact from '../sections/Contact'
import Seo from '../components/Seo'
import { useEffect } from 'react'
import { useLocation } from 'react-router'

export default function Home() {
  const location = useLocation()

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace('#', '')
      const el = document.getElementById(id)
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 80)
      }
    }
  }, [location])

  return (
    <>
      <Seo path="/" />
      <Hero />
      <Stats />
      <Products />
      <CasesPreview />
      <Craftsmanship />
      <Process />
      <About />
      <WhyUs />
      <Testimonials />
      <CTA />
      <Contact />
    </>
  )
}
