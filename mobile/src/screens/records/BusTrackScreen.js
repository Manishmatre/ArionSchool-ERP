import React from 'react';
import { Linking } from 'react-native';
import { Page, Card, Note, Button, useRecords } from '../../components/SchoolDesk';
import { useAuth } from '../../context/AuthContext';

export default function BusTrackScreen() {
  const { student, isAdmin } = useAuth();
  const records = useRecords(isAdmin ? '/transport/live-fleet' : student?._id && '/transport/live-fleet?student=' + student._id);
  const [error, setError] = React.useState('');
  return <Page title={isAdmin ? 'Campus fleet' : 'Assigned transport'} records={records}>
    {!isAdmin && !student && <Note>Select a student first.</Note>}
    {records.data?.length === 0 && <Note>{isAdmin ? 'No active vehicles.' : 'No active bus assigned.'}</Note>}
    {!!error && <Note>{error}</Note>}
    {records.data?.map(({ vehicle, lastKnownLocation: point }) => <Card key={vehicle._id} title={vehicle.busNumber}>
      <Note>{vehicle.vehicleNumber} · {vehicle.driverName}</Note>
      {!!vehicle.driverMobile && <Note>Driver · {vehicle.driverMobile}</Note>}
      {point ? <>
        <Note>Last reported · {new Date(point.timestamp).toLocaleString()}</Note>
        <Note>{point.speedKmh} km/h · {point.latitude}, {point.longitude}</Note>
        <Button label="Open last location" onPress={() =>
          Linking.openURL(`https://maps.google.com/?q=${point.latitude},${point.longitude}`)
            .catch(() => setError('Could not open maps. Use the coordinates above.'))} />
      </> : <Note>No location has been reported.</Note>}
    </Card>)}
  </Page>;
}
