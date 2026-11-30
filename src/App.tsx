import { HashRouter, Route, Routes } from 'react-router-dom'
import Exercise from './screens/Exercise'
import Finish from './screens/Finish'
import History from './screens/History'
import LogSet from './screens/LogSet'
import NewGym from './screens/NewGym'
import Programmes from './screens/Programmes'
import Today from './screens/Today'
import Twinge from './screens/Twinge'
import SignIn from './screens/SignIn'
import ProgrammeDetail from './screens/ProgrammeDetail'
import Body from './screens/Body'
import BodyLog from './screens/BodyLog'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/exercise/:slot" element={<Exercise />} />
        <Route path="/log/:slot/:set" element={<LogSet />} />
        <Route path="/twinge/:slot" element={<Twinge />} />
        <Route path="/finish" element={<Finish />} />
        <Route path="/programmes" element={<Programmes />} />
        <Route path="/gym/new" element={<NewGym />} />
        <Route path="/progress" element={<History />} />
        <Route path="/history" element={<History />} />
        <Route path="/signin" element={<SignIn />} />
        <Route path="/programme/:id" element={<ProgrammeDetail />} />
        <Route path="/body" element={<Body />} />
        <Route path="/body/log" element={<BodyLog />} />
      </Routes>
    </HashRouter>
  )
}
