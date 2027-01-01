### React

- **New: a microphone in a `NockerlTextArea`,** for every field where somebody writes a prompt. `onMic` shows it, and `recording` says how the recording is doing. While somebody speaks, the pill with the peaks stands in the field, with "Cancel" before it and a check in the place of the microphone. The field keeps its height meanwhile, and grows little by little as soon as the words are there. The app records, and `micDisabled` turns the microphone off while another field does. `accessory` puts something at the start of the same line, like a button with the account.
- **`showLabel={false}` leaves the label of a `NockerlTextArea` to a screen reader,** for a field that says by itself what it is for.
